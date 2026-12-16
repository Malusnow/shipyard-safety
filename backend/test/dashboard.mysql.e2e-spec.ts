import { Test } from '@nestjs/testing';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { DashboardRepository } from '../src/modules/dashboard/dashboard.repository';

const mysqlDescribe =
  process.env.RUN_MYSQL_TESTS === '1' ? describe : describe.skip;

mysqlDescribe('Dashboard real MySQL aggregates', () => {
  it('counts states, approval rounds and current assignees without multiplying records', async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const database = module.get(DatabaseService);
    const rollback = new Error('fixture rollback');
    try {
      await expect(
        database.transaction(async (connection) => {
          const repository = new DashboardRepository({
            execute: async (sql: string, values: number[]) =>
              (await connection.execute(sql, values))[0],
          } as DatabaseService);
          const marker = 'dash' + Date.now();
          const [roles] = await connection.execute<RowDataPacket[]>(
            'SELECT id FROM roles WHERE code=?',
            ['WORKER'],
          );
          const insert = async (sql: string, values: (number | string)[]) =>
            (await connection.execute<ResultSetHeader>(sql, values))[0]
              .insertId;
          const worker = await insert(
            'INSERT INTO users(employee_no,real_name,password_hash,role_id) VALUES (?,?,?,?)',
            [marker, marker, 'unused', roles[0].id as number],
          );
          const other = await insert(
            'INSERT INTO users(employee_no,real_name,password_hash,role_id) VALUES (?,?,?,?)',
            [marker + 'b', marker, 'unused', roles[0].id as number],
          );
          expect(await repository.workerPermits(worker)).toEqual({
            myTotalPermits: 0,
            myPendingPermits: 0,
            myInProgressPermits: 0,
            myApprovedPermits: 0,
            myPendingHandlingPermits: 0,
          });
          expect(await repository.workerHazards(worker)).toEqual({
            myRectificationTasks: 0,
          });
          const type = await insert('INSERT INTO work_types(name) VALUES (?)', [
            marker,
          ]);
          const location = await insert(
            'INSERT INTO work_locations(name) VALUES (?)',
            [marker],
          );
          let permit = 0;
          for (const status of [
            'PENDING',
            'RETURNED',
            'WITHDRAWN',
            'APPROVED',
            'IN_PROGRESS',
            'SUSPENDED',
            'COMPLETED',
            'CANCELLED',
            'TERMINATED',
          ]) {
            permit = await insert(
              `INSERT INTO work_permits(applicant_id,work_type_id,location_id,title,description,safety_measures,planned_start_at,planned_end_at,status,actual_start_at,actual_end_at)
            VALUES (?,?,?,?,'d','s','2020-01-01','2020-01-02',?,
            ${['IN_PROGRESS', 'SUSPENDED', 'COMPLETED', 'TERMINATED'].includes(status) ? "'2020-01-01'" : 'NULL'},
            ${['COMPLETED', 'TERMINATED'].includes(status) ? "'2020-01-02'" : 'NULL'})`,
              [worker, type, location, marker, status],
            );
          }
          expect(await repository.workerPermits(worker)).toEqual({
            myTotalPermits: 9,
            myPendingPermits: 1,
            myInProgressPermits: 1,
            myApprovedPermits: 1,
            myPendingHandlingPermits: 2,
          });
          for (const result of ['RETURNED', 'RETURNED', 'APPROVED'])
            await insert(
              'INSERT INTO approval_records(permit_id,approver_id,result,opinion) VALUES (?,?,?,?)',
              [permit, other, result, 'test'],
            );
          expect(await repository.approvals(other)).toEqual({
            myApprovals: 3,
            myApprovedApprovals: 1,
            myReturnedApprovals: 2,
          });
          for (const status of [
            'PENDING_RECTIFICATION',
            'PENDING_REINSPECTION',
            'CLOSED',
          ]) {
            await insert(
              `INSERT INTO hazards(permit_id,location_id,reporter_id,assignee_id,assigned_by,assigned_at,title,description,source,severity,status,closed_at)
            VALUES (?,?,?,?,?,UTC_TIMESTAMP(),?,'d','APPROVAL','GENERAL',?,${status === 'CLOSED' ? 'UTC_TIMESTAMP()' : 'NULL'})`,
              [permit, location, other, worker, other, marker, status],
            );
          }
          expect(await repository.workerHazards(worker)).toEqual({
            myRectificationTasks: 1,
          });
          expect(await repository.workerHazards(other)).toEqual({
            myRectificationTasks: 0,
          });
          const [expected] = await connection.execute<RowDataPacket[]>(
            "SELECT COUNT(*) n FROM hazards WHERE status<>'CLOSED'",
          );
          expect((await repository.safetyHazards()).openHazards).toBe(
            Number(expected[0].n),
          );
          const [users] = await connection.execute<RowDataPacket[]>(
            'SELECT COUNT(*) n FROM users',
          );
          expect((await repository.users()).totalUsers).toBe(
            Number(users[0].n),
          );
          const [pending] = await connection.execute<RowDataPacket[]>(
            "SELECT COUNT(*) n FROM work_permits WHERE status='PENDING'",
          );
          expect((await repository.pendingPermits()).pendingPermits).toBe(
            Number(pending[0].n),
          );
          throw rollback;
        }),
      ).rejects.toBe(rollback);
    } finally {
      await module.close();
    }
  });
});
