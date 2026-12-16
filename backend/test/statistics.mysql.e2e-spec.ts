import { Test } from '@nestjs/testing';
import type { PoolConnection } from 'mysql2/promise';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { StatisticsRepository } from '../src/modules/statistics/statistics.repository';

const mysqlDescribe =
  process.env.RUN_MYSQL_TESTS === '1' ? describe : describe.skip;

mysqlDescribe('Statistics real MySQL', () => {
  it('aggregates independent cohorts, boundaries, disabled dimensions and multi-round closure without duplicates', async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const database = module.get(DatabaseService);
    const rollback = new Error('fixture rollback');
    try {
      await expect(
        database.transaction(async (connection) => {
          // 聚合查询共用夹具事务连接，测试结束后整体回滚。
          const repository = new StatisticsRepository({
            readSnapshot: <T>(
              work: (connection: PoolConnection) => Promise<T>,
            ) => work(connection),
          } as DatabaseService);
          const insert = async (
            sql: string,
            values: (number | string | null)[],
          ) =>
            (await connection.execute<ResultSetHeader>(sql, values))[0]
              .insertId;
          const marker = 'stats' + Date.now();
          const [roles] = await connection.execute<RowDataPacket[]>(
            "SELECT id FROM roles WHERE code='WORKER'",
          );
          const worker = await insert(
            'INSERT INTO users(employee_no,real_name,password_hash,role_id) VALUES (?,?,?,?)',
            [marker, marker, 'unused', roles[0].id as number],
          );
          const type = await insert(
            'INSERT INTO work_types(name,status) VALUES (?,0)',
            [marker],
          );
          const location = await insert(
            'INSERT INTO work_locations(name,status) VALUES (?,0)',
            [marker],
          );
          const start = new Date('1901-01-14T16:00:00Z');
          const end = new Date('1901-03-10T16:00:00Z');
          const empty = await repository.overview(start, end, 'day');
          expect(empty.summary).toEqual({
            newPermitCount: 0,
            newHazardCount: 0,
            closedHazardCount: 0,
            closureRate: null,
            averageClosureDurationSeconds: null,
          });
          expect(empty.workTypes).toEqual([]);
          expect(empty.locations).toEqual([]);
          expect(empty.severities).toEqual([
            { severity: 'GENERAL', hazardCount: 0 },
            { severity: 'MAJOR', hazardCount: 0 },
          ]);
          const permit = async (created: string, status = 'PENDING') =>
            insert(
              `INSERT INTO work_permits(applicant_id,work_type_id,location_id,title,description,safety_measures,planned_start_at,planned_end_at,created_at,submitted_at,status,actual_start_at,actual_end_at)
           VALUES (?,?,?,?,'d','s','1900-01-01','1900-01-02',?,'1902-01-01',?,${status === 'TERMINATED' ? "'1900-01-01','1900-01-02'" : 'NULL,NULL'})`,
              [worker, type, location, marker, created, status],
            );
          const old = await permit('1901-01-14 15:59:59', 'TERMINATED');
          const current = await permit('1901-01-14 16:00:00', 'CANCELLED');
          await permit('1901-03-10 15:59:59', 'APPROVED'); // 已过期的批准作业仍计入统计。
          await permit('1901-03-10 16:00:00'); // 恰好位于上界的记录不计入统计。
          for (const result of ['RETURNED', 'RETURNED', 'APPROVED']) {
            await insert(
              'INSERT INTO approval_records(permit_id,approver_id,result,opinion) VALUES (?,?,?,?)',
              [current, worker, result, 'test'],
            );
          }
          const hazard = async (
            p: number,
            created: string,
            closed: string | null,
            severity = 'GENERAL',
          ) =>
            insert(
              `INSERT INTO hazards(permit_id,location_id,reporter_id,assignee_id,assigned_by,assigned_at,title,description,source,severity,status,created_at,closed_at)
           VALUES (?,?,?,?,?,'1901-01-01',?,'d','APPROVAL',?,?,?,?)`,
              [
                p,
                location,
                worker,
                worker,
                worker,
                marker,
                severity,
                closed === null ? 'PENDING_RECTIFICATION' : 'CLOSED',
                created,
                closed,
              ],
            );
          const multi = await hazard(
            old,
            '1901-01-14 16:00:00',
            '1901-03-15 16:00:00',
            'MAJOR',
          );
          await hazard(current, '1901-02-01 00:00:00', null);
          await hazard(current, '1901-03-10 15:59:59', '1901-03-10 15:59:59');
          await hazard(old, '1901-01-14 15:59:59', '1901-01-15 00:00:00');
          await hazard(old, '1901-03-10 16:00:00', null);
          for (const [created, inspected, result] of [
            ['1901-01-15', '1901-01-16', 'FAILED'],
            ['1901-03-15', '1901-03-15 16:00:00', 'PASSED'],
          ]) {
            const rectification = await insert(
              'INSERT INTO rectifications(hazard_id,rectifier_id,content,created_at) VALUES (?,?,?,?)',
              [multi, worker, 'test', created],
            );
            await insert(
              'INSERT INTO reinspection_records(rectification_id,inspector_id,result,opinion,created_at) VALUES (?,?,?,?,?)',
              [rectification, worker, result, 'test', inspected],
            );
          }
          const data = await repository.overview(start, end, 'day');
          expect(data.summary).toEqual({
            newPermitCount: 2,
            newHazardCount: 3,
            closedHazardCount: 2,
            closureRate: 66.67,
            averageClosureDurationSeconds: (60 * 86400) / 2,
          });
          expect(data.workTypes).toEqual([
            {
              workTypeId: type,
              workTypeName: marker,
              permitCount: 2,
              hazardCount: 3,
            },
          ]);
          expect(data.locations).toEqual([
            { locationId: location, locationName: marker, hazardCount: 3 },
          ]);
          expect(data.severities).toEqual([
            { severity: 'GENERAL', hazardCount: 2 },
            { severity: 'MAJOR', hazardCount: 1 },
          ]);
          expect(data.trend).toEqual([
            { period: '1901-01-15', permitCount: 1, hazardCount: 1 },
            { period: '1901-02-01', permitCount: 0, hazardCount: 1 },
            { period: '1901-03-10', permitCount: 1, hazardCount: 1 },
          ]);
          const monthly = await repository.overview(start, end, 'month');
          expect(monthly.trend.map((row) => row.period)).toEqual([
            '1901-01',
            '1901-02',
            '1901-03',
          ]);
          expect(
            monthly.trend.reduce((sum, row) => sum + row.hazardCount, 0),
          ).toBe(3);
          const open = await repository.overview(
            new Date('1901-01-31T16:00:00Z'),
            new Date('1901-02-01T16:00:00Z'),
            'day',
          );
          expect(open.summary.closureRate).toBe(0);
          expect(open.summary.averageClosureDurationSeconds).toBeNull();
          expect(open.workTypes[0]).toMatchObject({
            permitCount: 0,
            hazardCount: 1,
          });
          const immediate = await repository.overview(
            new Date('1901-03-09T16:00:00Z'),
            end,
            'day',
          );
          expect(immediate.summary.averageClosureDurationSeconds).toBe(0);
          const [plan] = await connection.execute<RowDataPacket[]>(
            'EXPLAIN SELECT COUNT(*) FROM hazards WHERE created_at>=? AND created_at<?',
            [start, end],
          );
          console.info(
            'statistics EXPLAIN:',
            plan.map((row) => ({
              table: row.table as string,
              type: row.type as string,
              key: row.key as string | null,
              rows: Number(row.rows),
            })),
          );
          throw rollback;
        }),
      ).rejects.toBe(rollback);
    } finally {
      await module.close();
    }
  });

  it('keeps a real snapshot stable across concurrent committed inserts and releases it on failure', async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const database = module.get(DatabaseService);
    const marker = 'snapshot' + Date.now();
    try {
      await database.readSnapshot(async (connection) => {
        const count = async () =>
          Number(
            (
              await connection.execute<RowDataPacket[]>(
                'SELECT COUNT(*) AS n FROM work_types WHERE name=?',
                [marker],
              )
            )[0][0].n,
          );
        expect(await count()).toBe(0);
        await database.execute<ResultSetHeader>(
          'INSERT INTO work_types(name) VALUES (?)',
          [marker],
        );
        expect(await count()).toBe(0);
        const rows = await database.execute<RowDataPacket[]>(
          'SELECT COUNT(*) AS n FROM work_types WHERE name=?',
          [marker],
        );
        expect(Number(rows[0].n)).toBe(1);
      });
      const error = new Error('failed aggregate');
      await expect(
        database.readSnapshot(() => Promise.reject(error)),
      ).rejects.toBe(error);
      expect(
        (
          await database.execute<RowDataPacket[]>(
            'SELECT COUNT(*) AS n FROM work_types WHERE name=?',
            [marker],
          )
        )[0].n,
      ).toBe(1);
    } finally {
      await database.execute('DELETE FROM work_types WHERE name=?', [marker]);
      await module.close();
    }
  });
});
