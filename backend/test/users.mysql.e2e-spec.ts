import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';

// 显式选择运行：使用 .env 中的真实 MySQL，仅清理本套测试创建的记录。
const mysqlDescribe =
  process.env.RUN_MYSQL_TESTS === '1' ? describe : describe.skip;

mysqlDescribe('Users API with real MySQL', () => {
  let app: INestApplication<App>;
  let database: DatabaseService;
  let jwt: JwtService;
  let token: string;
  let adminId: number;
  let workerRole: number;
  let adminRole: number;
  let approverRole: number;
  let locationId: number;
  let typeId: number;
  let permitOwnerId: number;
  const userIds: number[] = [];
  const permitIds: number[] = [];
  const hazardIds: number[] = [];
  const marker = `ut${Date.now()}`;
  const password = 'test-password-123';
  const post = (body: object, credential = token) =>
    request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${credential}`)
      .send(body);
  const patch = (id: number, body: object, credential = token) =>
    request(app.getHttpServer())
      .patch(`/api/users/${id}`)
      .set('Authorization', `Bearer ${credential}`)
      .send(body);

  async function createUser(suffix: string, roleId = workerRole) {
    const response = await post({
      employeeNo: `${marker}${suffix.slice(-12)}`,
      realName: `${marker}姓名%_`,
      roleId,
      password,
    }).expect(201);
    const id = (response.body as { data: { id: number } }).data.id;
    userIds.push(id);
    expect((response.body as { data: unknown }).data).not.toHaveProperty(
      'passwordHash',
    );
    return id;
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    database = module.get(DatabaseService);
    jwt = module.get(JwtService);
    await database.ping();
    const roles = await database.execute<RowDataPacket[]>(
      'SELECT id, code FROM roles',
      [],
    );
    adminRole = roles.find((r) => r.code === 'ADMIN')!.id as number;
    workerRole = roles.find((r) => r.code === 'WORKER')!.id as number;
    approverRole = roles.find((r) => r.code === 'APPROVER')!.id as number;
    const result = await database.execute<ResultSetHeader>(
      `INSERT INTO users (employee_no, real_name, password_hash, role_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`${marker}admin`, marker, 'unused-fixture-hash', adminRole],
    );
    adminId = result.insertId;
    userIds.push(adminId);
    token = await jwt.signAsync({ sub: adminId });
    locationId = (
      await database.execute<ResultSetHeader>(
        'INSERT INTO work_locations (name) VALUES (?)',
        [marker],
      )
    ).insertId;
    typeId = (
      await database.execute<ResultSetHeader>(
        'INSERT INTO work_types (name) VALUES (?)',
        [marker],
      )
    ).insertId;
    permitOwnerId = await createUser('permit-owner');
    await patch(permitOwnerId, { realName: '关联作业申请人' }).expect(200);
  });

  afterAll(async () => {
    if (database) {
      for (const id of hazardIds)
        await database.execute<ResultSetHeader>(
          'DELETE FROM hazards WHERE id = ?',
          [id],
        );
      for (const id of permitIds)
        await database.execute<ResultSetHeader>(
          'DELETE FROM work_permits WHERE id = ?',
          [id],
        );
      for (const id of userIds)
        await database.execute<ResultSetHeader>(
          'DELETE FROM users WHERE id = ? AND employee_no LIKE ?',
          [id, `${marker}%`],
        );
      if (locationId)
        await database.execute<ResultSetHeader>(
          'DELETE FROM work_locations WHERE id = ? AND name = ?',
          [locationId, marker],
        );
      if (typeId)
        await database.execute<ResultSetHeader>(
          'DELETE FROM work_types WHERE id = ? AND name = ?',
          [typeId, marker],
        );
    }
    if (app) await app.close();
  });

  it('queries roles, creates/searches/paginates users and enforces literal wildcard search', async () => {
    const id = await createUser('search');
    const roles = await request(app.getHttpServer())
      .get('/api/roles')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect((roles.body as { data: unknown }).data).toHaveLength(4);
    const response = await request(app.getHttpServer())
      .get('/api/users')
      .query({
        keyword: `${marker}姓名%_`,
        roleId: workerRole,
        status: 1,
        pageSize: 1,
      })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect((response.body as { data: unknown }).data).toMatchObject({
      total: 1,
      page: 1,
      pageSize: 1,
      items: [{ id }],
    });
    expect(
      (response.body as { data: { items: { createdAt: string }[] } }).data
        .items[0].createdAt,
    ).toMatch(/Z$/);
    const empty = await request(app.getHttpServer())
      .get('/api/users')
      .query({ keyword: `${marker}姓名%_`, page: 2, pageSize: 1 })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect((empty.body as { data: unknown }).data).toMatchObject({
      total: 1,
      items: [],
    });
    await post({
      employeeNo: `${marker}search`,
      realName: marker,
      roleId: workerRole,
      password,
    })
      .expect(409)
      .expect(({ body }: { body: { code: string } }) =>
        expect(body.code).toBe('DUPLICATE'),
      );
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ employeeNo: `${marker}search`, password })
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/roles')
      .set(
        'Authorization',
        `Bearer ${(login.body as { data: { accessToken: string } }).data.accessToken}`,
      )
      .expect(403);
  });

  it('updates role and status, resets password and checks current identity with existing JWT', async () => {
    const id = await createUser('update');
    const workerToken = await jwt.signAsync({ sub: id });
    await patch(id, { realName: '新姓名', roleId: approverRole }).expect(200);
    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${workerToken}`)
      .expect(200);
    expect((me.body as { data: { roleCode: string } }).data.roleCode).toBe(
      'APPROVER',
    );
    await patch(id, { status: 0 }).expect(200);
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${workerToken}`)
      .expect(401);
    await patch(id, { status: 1 }).expect(200);
    await request(app.getHttpServer())
      .patch(`/api/users/${id}/password`)
      .set('Authorization', `Bearer ${token}`)
      .send({ newPassword: 'new-password-456' })
      .expect(200)
      .expect(({ body }: { body: { data: unknown } }) =>
        expect(body.data).toBeNull(),
      );
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ employeeNo: `${marker}update`, password: 'new-password-456' })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ employeeNo: `${marker}update`, password })
      .expect(401);
    await patch(id, {}).expect(400);
    await patch(id, { roleId: 2147483647 }).expect(400);
    await patch(2147483647, { status: 0 }).expect(404);
    await patch(adminId, { status: 0 }).expect(409);
    await patch(adminId, { roleId: workerRole }).expect(409);
  });

  it.each([
    'PENDING',
    'RETURNED',
    'APPROVED',
    'IN_PROGRESS',
    'SUSPENDED',
    'WITHDRAWN',
    'COMPLETED',
    'CANCELLED',
    'TERMINATED',
  ])('checks actual permit state %s', async (status) => {
    const id = await createUser(status);
    const started = [
      'IN_PROGRESS',
      'SUSPENDED',
      'COMPLETED',
      'TERMINATED',
    ].includes(status);
    const ended = ['COMPLETED', 'TERMINATED'].includes(status);
    const result = await database.execute<ResultSetHeader>(
      `INSERT INTO work_permits (applicant_id, work_type_id, location_id, title, description, safety_measures, planned_start_at, planned_end_at, status, actual_start_at, actual_end_at) VALUES (?, ?, ?, ?, ?, ?, '2026-01-01', '2026-01-02', ?, ?, ?)`,
      [
        id,
        typeId,
        locationId,
        marker,
        marker,
        marker,
        status,
        started ? '2026-01-01' : null,
        ended ? '2026-01-02' : null,
      ],
    );
    permitIds.push(result.insertId);
    const terminal = ['COMPLETED', 'CANCELLED', 'TERMINATED'].includes(status);
    const response = await patch(id, { status: 0 }).expect(
      terminal ? 200 : 409,
    );
    if (!terminal) {
      expect((response.body as { code: string }).code).toBe('IN_USE');
      await patch(id, { roleId: approverRole }).expect(409);
    }
  });

  it.each(['PENDING_RECTIFICATION', 'PENDING_REINSPECTION', 'CLOSED'])(
    'checks actual hazard state %s',
    async (status) => {
      const id = await createUser(status);
      const permit = await database.execute<ResultSetHeader>(
        "INSERT INTO work_permits (applicant_id,work_type_id,location_id,title,description,safety_measures,planned_start_at,planned_end_at,status,actual_start_at) VALUES (?,?,?,?,?,?,'2026-01-01','2026-01-02','IN_PROGRESS','2026-01-01')",
        [permitOwnerId, typeId, locationId, marker, marker, marker],
      );
      permitIds.push(permit.insertId);
      const result = await database.execute<ResultSetHeader>(
        `INSERT INTO hazards (permit_id, location_id, reporter_id, assignee_id, assigned_by, title, description, source, severity, status, assigned_at, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'WORK_PATROL', 'GENERAL', ?, UTC_TIMESTAMP(), ?)`,
        [
          permit.insertId,
          locationId,
          adminId,
          id,
          adminId,
          marker,
          marker,
          status,
          status === 'CLOSED' ? '2026-01-02' : null,
        ],
      );
      hazardIds.push(result.insertId);
      const response = await patch(id, { status: 0 }).expect(
        status === 'CLOSED' ? 200 : 409,
      );
      if (status !== 'CLOSED') {
        expect((response.body as { code: string }).code).toBe('IN_USE');
        await patch(id, { roleId: approverRole }).expect(409);
      }
    },
  );

  it('rolls back real writes on failure', async () => {
    const id = await createUser('rollback');
    await expect(
      database.transaction(async (connection) => {
        await connection.execute(
          'UPDATE users SET real_name = ? WHERE id = ?',
          ['must-rollback', id],
        );
        throw new Error('test rollback');
      }),
    ).rejects.toThrow('test rollback');
    const [row] = await database.execute<RowDataPacket[]>(
      'SELECT real_name FROM users WHERE id = ?',
      [id],
    );
    expect(row.real_name).toBe(`${marker}姓名%_`);
  });

  it.each([
    { change: { status: 0 }, losingStatus: 401 },
    { change: { roleId: 0 }, losingStatus: 403 },
  ])(
    'serializes mutual admin changes: %j',
    async ({ change, losingStatus }) => {
      const suffix = losingStatus === 401 ? 'disable' : 'demote';
      const a = await createUser(`${suffix}A`, adminRole);
      const b = await createUser(`${suffix}B`, adminRole);
      const [ta, tb] = await Promise.all([
        jwt.signAsync({ sub: a }),
        jwt.signAsync({ sub: b }),
      ]);
      const changeDto = losingStatus === 401 ? change : { roleId: workerRole };
      const responses = await Promise.all([
        patch(b, changeDto, ta),
        patch(a, changeDto, tb),
      ]);
      expect(responses.map((r) => r.status).sort()).toEqual([
        200,
        losingStatus,
      ]);
      const rows = await database.execute<RowDataPacket[]>(
        'SELECT status, role_id FROM users WHERE id IN (?, ?)',
        [a, b],
      );
      expect(
        rows.filter((r) => r.status === 1 && r.role_id === adminRole),
      ).toHaveLength(1);
    },
  );
});
