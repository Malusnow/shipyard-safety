import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { PermitsRepository } from '../src/modules/permits/permits.repository';
import { HazardsRepository } from '../src/modules/hazards/hazards.repository';
import type { Permit } from '../src/modules/permits/permits.types';

const mysqlDescribe =
  process.env.RUN_MYSQL_TESTS === '1' ? describe : describe.skip;

mysqlDescribe('Permits with real MySQL', () => {
  let app: INestApplication<App>,
    db: DatabaseService,
    jwt: JwtService,
    hazards: HazardsRepository,
    repository: PermitsRepository;
  let typeId: number, locationId: number;
  const marker = `pt${Date.now()}`;
  const users: number[] = [],
    permits: number[] = [];
  const tokens: Record<string, string> = {};
  const ids: Record<string, number> = {};

  const call = (role: string, method: 'get' | 'post' | 'patch', path: string) =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set('Authorization', `Bearer ${tokens[role]}`);

  const input = () => ({
    workTypeId: typeId,
    locationId,
    title: `${marker}%_`,
    description: '说明',
    safetyMeasures: '措施',
    plannedStartAt: new Date(Date.now() - 3600000).toISOString(),
    plannedEndAt: new Date(Date.now() + 86400000).toISOString(),
  });

  async function create(role = 'WORKER') {
    const res = await call(role, 'post', '/permits').send(input()).expect(201);
    const permit = (res.body as { data: Permit }).data;
    permits.push(permit.id);
    return permit.id;
  }

  const approve = (id: number, result = 'APPROVED', role = 'APPROVER') =>
    call(role, 'post', `/permits/${id}/approve`).send({
      result,
      opinion: '现场检查意见',
    });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    db = module.get(DatabaseService);
    jwt = module.get(JwtService);
    hazards = module.get(HazardsRepository);
    repository = module.get(PermitsRepository);
    await db.ping();
    const roles = await db.execute<RowDataPacket[]>(
      'SELECT id,code FROM roles',
      [],
    );
    for (const role of [
      'WORKER',
      'APPROVER',
      'SAFETY_MANAGER',
      'ADMIN',
      'OTHER_WORKER',
      'OTHER_APPROVER',
    ]) {
      const code = role.replace('OTHER_', '');
      const roleId = roles.find((row) => row.code === code)!.id as number;
      const user = await db.execute<ResultSetHeader>(
        'INSERT INTO users (employee_no,real_name,password_hash,role_id,status) VALUES (?,?,?,?,1)',
        [`${marker}${role}`, `${marker}${role}%_`, 'fixture-unused', roleId],
      );
      users.push(user.insertId);
      ids[role] = user.insertId;
      tokens[role] = await jwt.signAsync({ sub: user.insertId });
    }
    typeId = (
      await db.execute<ResultSetHeader>(
        'INSERT INTO work_types (name) VALUES (?)',
        [marker],
      )
    ).insertId;
    locationId = (
      await db.execute<ResultSetHeader>(
        'INSERT INTO work_locations (name) VALUES (?)',
        [marker],
      )
    ).insertId;
  });

  afterAll(async () => {
    if (db) {
      for (const id of permits) {
        await db.execute('DELETE FROM hazards WHERE permit_id=?', [id]);
        await db.execute('DELETE FROM approval_records WHERE permit_id=?', [
          id,
        ]);
        await db.execute('DELETE FROM work_permits WHERE id=?', [id]);
      }
      for (const id of users)
        await db.execute(
          'DELETE FROM users WHERE id=? AND employee_no LIKE ?',
          [id, `${marker}%`],
        );
      if (typeId)
        await db.execute('DELETE FROM work_types WHERE id=? AND name=?', [
          typeId,
          marker,
        ]);
      if (locationId)
        await db.execute('DELETE FROM work_locations WHERE id=? AND name=?', [
          locationId,
          marker,
        ]);
    }
    if (app) await app.close();
  });

  it('withdraws, edits, resubmits and preserves approval history', async () => {
    const id = await create();
    await call('WORKER', 'post', `/permits/${id}/withdraw`).expect(200);
    await call('WORKER', 'patch', `/permits/${id}`)
      .send({ title: '修改后' })
      .expect(200);
    await call('WORKER', 'patch', `/permits/${id}`).send({}).expect(400);
    await call('WORKER', 'post', `/permits/${id}/resubmit`).expect(200);
    await approve(id, 'RETURNED').expect(200);
    await call('WORKER', 'post', `/permits/${id}/resubmit`).expect(200);
    await approve(id).expect(200);
    const res = await call('WORKER', 'get', `/permits/${id}`).expect(200);
    expect(
      (res.body as { data: { approvals: unknown[] } }).data.approvals,
    ).toHaveLength(2);
    await call('WORKER', 'post', `/permits/${id}/cancel`).expect(200);
  });

  it('stores timezone inputs consistently at second precision', async () => {
    const res = await call('WORKER', 'post', '/permits')
      .send({
        ...input(),
        plannedStartAt: '2099-01-01T08:00:00.900+08:00',
        plannedEndAt: '2099-01-01T08:00:01.900+08:00',
      })
      .expect(201);
    const permit = (res.body as { data: Permit }).data;
    permits.push(permit.id);
    expect(permit.plannedStartAt).toBe('2099-01-01T00:00:00.000Z');
    expect(permit.plannedEndAt).toBe('2099-01-01T00:00:01.000Z');
  });

  it('filters title and applicant name literally with scoped counts', async () => {
    const id = await create();
    for (const keyword of [`${marker}%_`, `${marker}WORKER%_`]) {
      const res = await call('WORKER', 'get', '/permits')
        .query({ keyword, workTypeId: typeId, locationId, pageSize: 100 })
        .expect(200);
      expect(
        (res.body as { data: { items: Permit[] } }).data.items.map((p) => p.id),
      ).toContain(id);
    }
    const other = await call('OTHER_WORKER', 'get', '/permits')
      .query({ keyword: marker })
      .expect(200);
    expect((other.body as { data: { total: number } }).data.total).toBe(0);
    await call('OTHER_WORKER', 'get', `/permits/${id}`).expect(404);
    await call('OTHER_WORKER', 'post', `/permits/${id}/cancel`).expect(404);
    await call('ADMIN', 'get', `/permits/${id}`).expect(403);
  });

  it('returns multiple hazards atomically and blocks resubmit, preserving hazards on cancel', async () => {
    const id = await create();
    const res = await call('APPROVER', 'post', `/permits/${id}/approve`)
      .send({
        result: 'RETURNED',
        opinion: '退回',
        hazards: [
          { title: '一般隐患', description: '描述', severity: 'GENERAL' },
          { title: '重大隐患', description: '描述', severity: 'MAJOR' },
        ],
      })
      .expect(200);
    expect(
      (res.body as { data: { hazards: unknown[] } }).data.hazards,
    ).toHaveLength(2);
    await call('WORKER', 'patch', `/permits/${id}`)
      .send({ description: '修改' })
      .expect(200);
    await call('WORKER', 'post', `/permits/${id}/resubmit`)
      .expect(409)
      .expect(({ body }: { body: { code: string } }) =>
        expect(body.code).toBe('OPEN_HAZARDS'),
      );
    await call('WORKER', 'post', `/permits/${id}/cancel`).expect(200);
    const rows = await db.execute<RowDataPacket[]>(
      'SELECT source,status,location_id,reporter_id,assignee_id FROM hazards WHERE permit_id=?',
      [id],
    );
    expect(rows).toHaveLength(2);
    for (const row of rows)
      expect(row).toMatchObject({
        source: 'APPROVAL',
        status: 'UNASSIGNED',
        location_id: locationId,
        reporter_id: ids.APPROVER,
        assignee_id: null,
      });
  });

  it('rolls back approval and first hazard when second hazard fails', async () => {
    const id = await create();
    const original = hazards.createApproval.bind(hazards);
    let count = 0;
    const spy = jest
      .spyOn(hazards, 'createApproval')
      .mockImplementation(async (...args) => {
        if (++count === 2) throw new Error('injected failure');
        return original(...args);
      });
    try {
      await call('APPROVER', 'post', `/permits/${id}/approve`)
        .send({
          result: 'RETURNED',
          opinion: '退回',
          hazards: [
            { title: '一', description: '描述', severity: 'GENERAL' },
            { title: '二', description: '描述', severity: 'MAJOR' },
          ],
        })
        .expect(500);
    } finally {
      spy.mockRestore();
    }
    const res = await call('WORKER', 'get', `/permits/${id}`).expect(200);
    expect((res.body as { data: unknown }).data).toMatchObject({
      permit: { status: 'PENDING' },
      approvals: [],
      hazards: [],
    });
  });

  it('serializes two approvers and hides historical detail from uninvolved approver', async () => {
    const id = await create();
    const responses = await Promise.all([
      approve(id),
      approve(id, 'APPROVED', 'OTHER_APPROVER'),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    const loser = responses[0].status === 200 ? 'OTHER_APPROVER' : 'APPROVER';
    await call(loser, 'get', `/permits/${id}`).expect(404);
    const rows = await db.execute<RowDataPacket[]>(
      'SELECT id FROM approval_records WHERE permit_id=?',
      [id],
    );
    expect(rows).toHaveLength(1);
  });

  it('exposes pending history for inspection and only own approvals after processing', async () => {
    const id = await create();
    await approve(id, 'RETURNED').expect(200);
    await call('WORKER', 'post', `/permits/${id}/resubmit`).expect(200);
    const pending = await call(
      'OTHER_APPROVER',
      'get',
      `/permits/${id}`,
    ).expect(200);
    expect(
      (pending.body as { data: { approvals: unknown[] } }).data.approvals,
    ).toHaveLength(1);
    await approve(id, 'APPROVED', 'OTHER_APPROVER').expect(200);
    for (const role of ['APPROVER', 'OTHER_APPROVER']) {
      const detail = await call(role, 'get', `/permits/${id}`).expect(200);
      const records = (
        detail.body as { data: { approvals: { approverId: number }[] } }
      ).data.approvals;
      expect(records).toHaveLength(1);
      expect(records[0].approverId).toBe(ids[role]);
      const history = await call(role, 'get', '/approvals/mine')
        .query({ pageSize: 100 })
        .expect(200);
      expect(
        (
          history.body as { data: { items: { approverId: number }[] } }
        ).data.items.every((row) => row.approverId === ids[role]),
      ).toBe(true);
    }
    const safety = await call('SAFETY_MANAGER', 'get', `/permits/${id}`).expect(
      200,
    );
    expect(
      (safety.body as { data: { approvals: unknown[] } }).data.approvals,
    ).toHaveLength(2);
  });

  it('serializes withdrawal against approval', async () => {
    const id = await create();
    const responses = await Promise.all([
      approve(id),
      call('WORKER', 'post', `/permits/${id}/withdraw`),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('does not require enabled basic data for existing permits', async () => {
    const id = await create();
    await call('SAFETY_MANAGER', 'patch', `/work-types/${typeId}`)
      .send({ status: 0 })
      .expect(200);
    await call('SAFETY_MANAGER', 'patch', `/work-locations/${locationId}`)
      .send({ status: 0 })
      .expect(200);
    try {
      await call('WORKER', 'post', '/permits').send(input()).expect(400);
      await approve(id, 'RETURNED').expect(200);
      await call('WORKER', 'post', `/permits/${id}/resubmit`).expect(200);
      await approve(id).expect(200);
    } finally {
      await call('SAFETY_MANAGER', 'patch', `/work-types/${typeId}`)
        .send({ status: 1 })
        .expect(200);
      await call('SAFETY_MANAGER', 'patch', `/work-locations/${locationId}`)
        .send({ status: 1 })
        .expect(200);
    }
  });

  it('coordinates account restrictions with application creation', async () => {
    const responses = await Promise.all([
      call('OTHER_WORKER', 'post', '/permits').send(input()),
      call('ADMIN', 'patch', `/users/${ids.OTHER_WORKER}`).send({ status: 0 }),
    ]);
    if (responses[0].status === 201) {
      permits.push((responses[0].body as { data: Permit }).data.id);
      expect(responses[1].status).toBe(409);
    } else {
      expect(responses[0].status).toBe(401);
      expect(responses[1].status).toBe(200);
    }
    await call('ADMIN', 'patch', `/users/${ids.OTHER_WORKER}`)
      .send({ status: 1 })
      .expect(200);
  });

  it('coordinates new applications with concurrent basic-data disabling', async () => {
    for (const resource of ['work-types', 'work-locations']) {
      const target = resource === 'work-types' ? typeId : locationId;
      const results = await Promise.all([
        call('WORKER', 'post', '/permits').send(input()),
        call('SAFETY_MANAGER', 'patch', `/${resource}/${target}`).send({
          status: 0,
        }),
      ]);
      try {
        expect(results[1].status).toBe(200);
        expect([201, 400]).toContain(results[0].status);
        if (results[0].status === 201)
          permits.push((results[0].body as { data: Permit }).data.id);
        await call('WORKER', 'post', '/permits').send(input()).expect(400);
      } finally {
        await call('SAFETY_MANAGER', 'patch', `/${resource}/${target}`)
          .send({ status: 1 })
          .expect(200);
      }
    }
  });

  it('computes expiration without changing status and permits returning expired requests', async () => {
    const id = await create();
    await db.execute(
      'UPDATE work_permits SET planned_start_at=?,planned_end_at=? WHERE id=?',
      [new Date('2000-01-01Z'), new Date('2000-01-02Z'), id],
    );
    await approve(id)
      .expect(409)
      .expect(({ body }: { body: { code: string } }) =>
        expect(body.code).toBe('PERMIT_EXPIRED'),
      );
    const res = await approve(id, 'RETURNED').expect(200);
    expect(
      (res.body as { data: { permit: Permit } }).data.permit,
    ).toMatchObject({ status: 'RETURNED', expired: true });
    await call('WORKER', 'post', `/permits/${id}/resubmit`).expect(409);
  });

  async function started() {
    const id = await create();
    await approve(id).expect(200);
    await call('WORKER', 'post', `/permits/${id}/start`).expect(200);
    return id;
  }

  const patrolBody = (id: number) => ({
    permitId: id,
    title: '巡查隐患',
    description: '描述',
    severity: 'MAJOR',
  });

  it('executes, suspends, resumes and completes with server times', async () => {
    const id = await started();
    const get = async () =>
      (await call('SAFETY_MANAGER', 'get', `/permits/${id}`).expect(200))
        .body as { data: { permit: Permit } };
    const initial = (await get()).data.permit;
    expect(initial.lastControlByName).toBeNull();
    expect(initial.lastControlByEmployeeNo).toBeNull();
    const start = initial.actualStartAt;
    await call('SAFETY_MANAGER', 'post', `/permits/${id}/suspend`)
      .send({ reason: '现场暂停' })
      .expect(200);
    await call('WORKER', 'post', `/permits/${id}/complete`)
      .send({ siteCleared: true })
      .expect(409);
    await call('SAFETY_MANAGER', 'post', `/permits/${id}/resume`)
      .send({ reason: '现场确认恢复' })
      .expect(200);
    await db.execute(
      'UPDATE work_permits SET planned_end_at=UTC_TIMESTAMP()-INTERVAL 1 SECOND WHERE id=?',
      [id],
    );
    await call('WORKER', 'post', `/permits/${id}/complete`)
      .send({ siteCleared: true })
      .expect(200);
    const p = (await get()).data.permit;
    expect(p).toMatchObject({
      status: 'COMPLETED',
      actualStartAt: start,
      lastControlBy: ids.SAFETY_MANAGER,
      lastControlByName: `${marker}SAFETY_MANAGER%_`,
      lastControlByEmployeeNo: `${marker}SAFETY_MANAGER`,
      lastControlReason: '现场确认恢复',
      expired: true,
    });
    expect(p.actualEndAt).not.toBeNull();
  });

  it('records patrol and optional suspension, blocks resume and permits termination without deleting hazards', async () => {
    const id = await started();
    const res = await call('SAFETY_MANAGER', 'post', '/hazards')
      .send({ ...patrolBody(id), suspendPermit: true, reason: '停止作业' })
      .expect(201);
    expect(
      (res.body as { data: { hazard: object } }).data.hazard,
    ).toMatchObject({
      permitId: id,
      locationId,
      source: 'WORK_PATROL',
      status: 'UNASSIGNED',
      reporterId: ids.SAFETY_MANAGER,
    });
    await call('SAFETY_MANAGER', 'post', `/permits/${id}/resume`)
      .send({ reason: '恢复' })
      .expect(409);
    await call('SAFETY_MANAGER', 'post', '/hazards')
      .send(patrolBody(id))
      .expect(201);
    await call('SAFETY_MANAGER', 'post', `/permits/${id}/terminate`)
      .send({ reason: '终止' })
      .expect(200);
    await call('SAFETY_MANAGER', 'post', '/hazards')
      .send(patrolBody(id))
      .expect(409);
    const rows = await db.execute<RowDataPacket[]>(
      'SELECT id FROM hazards WHERE permit_id=?',
      [id],
    );
    expect(rows).toHaveLength(2);
  });

  it('does not automatically suspend major patrol hazards and blocks completion', async () => {
    const id = await started();
    const res = await call('SAFETY_MANAGER', 'post', '/hazards')
      .send(patrolBody(id))
      .expect(201);
    expect((res.body as { data: { permit: Permit } }).data.permit.status).toBe(
      'IN_PROGRESS',
    );
    await call('WORKER', 'post', `/permits/${id}/complete`)
      .send({ siteCleared: true })
      .expect(409);
  });

  it('rolls back patrol insertion if suspension update fails', async () => {
    const id = await started();
    const spy = jest
      .spyOn(repository, 'control')
      .mockRejectedValueOnce(new Error('injected suspension failure'));
    try {
      await call('SAFETY_MANAGER', 'post', '/hazards')
        .send({ ...patrolBody(id), suspendPermit: true, reason: '暂停' })
        .expect(500);
    } finally {
      spy.mockRestore();
    }
    expect(
      await db.execute<RowDataPacket[]>(
        'SELECT id FROM hazards WHERE permit_id=?',
        [id],
      ),
    ).toHaveLength(0);
    expect((await repository.find(id))!.status).toBe('IN_PROGRESS');
  });

  it('serializes duplicate starts and duplicate completions', async () => {
    const id = await create();
    await approve(id).expect(200);
    const starts = await Promise.all([
      call('WORKER', 'post', `/permits/${id}/start`),
      call('WORKER', 'post', `/permits/${id}/start`),
    ]);
    expect(starts.map((r) => r.status).sort()).toEqual([200, 409]);
    const ends = await Promise.all([
      call('WORKER', 'post', `/permits/${id}/complete`).send({
        siteCleared: true,
      }),
      call('WORKER', 'post', `/permits/${id}/complete`).send({
        siteCleared: true,
      }),
    ]);
    expect(ends.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('serializes patrol against completion', async () => {
    const id = await started();
    const [patrol, complete] = await Promise.all([
      call('SAFETY_MANAGER', 'post', '/hazards').send(patrolBody(id)),
      call('WORKER', 'post', `/permits/${id}/complete`).send({
        siteCleared: true,
      }),
    ]);
    expect([
      [201, 409],
      [409, 200],
    ]).toContainEqual([patrol.status, complete.status]);
    const permit = (await repository.find(id))!;
    const rows = await db.execute<RowDataPacket[]>(
      'SELECT id FROM hazards WHERE permit_id=?',
      [id],
    );
    expect(rows.length).toBe(permit.status === 'COMPLETED' ? 0 : 1);
  });

  it('enforces required permit, allowed sources and location consistency in SQL', async () => {
    const id = await started();
    for (const [permitId, source, place] of [
      [null, 'WORK_PATROL', locationId],
      [id, 'INVALID_SOURCE', locationId],
      [id, 'WORK_PATROL', locationId + 1000000],
    ]) {
      await expect(
        db.execute(
          "INSERT INTO hazards (permit_id,location_id,reporter_id,title,description,source,severity) VALUES (?,?,?,'测试','描述',?,'GENERAL')",
          [
            permitId as number | null,
            place as number,
            ids.SAFETY_MANAGER,
            source as string,
          ],
        ),
      ).rejects.toThrow();
    }
  });
});
