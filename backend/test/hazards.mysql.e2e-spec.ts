import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { PermitsRepository } from '../src/modules/permits/permits.repository';
import { UsersRepository } from '../src/modules/users/users.repository';
import { HazardsRepository } from '../src/modules/hazards/hazards.repository';
import type { Permit } from '../src/modules/permits/permits.types';

const mysqlDescribe =
  process.env.RUN_MYSQL_TESTS === '1' ? describe : describe.skip;

mysqlDescribe('Hazard management with real MySQL', () => {
  let app: INestApplication<App>,
    db: DatabaseService,
    jwt: JwtService,
    hazards: HazardsRepository,
    repository: PermitsRepository;
  let userRepository: UsersRepository;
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
    userRepository = module.get(UsersRepository);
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
        await db.execute(
          'DELETE ri FROM reinspection_records ri JOIN rectifications rt ON rt.id=ri.rectification_id JOIN hazards h ON h.id=rt.hazard_id WHERE h.permit_id=?',
          [id],
        );
        await db.execute(
          'DELETE rt FROM rectifications rt JOIN hazards h ON h.id=rt.hazard_id WHERE h.permit_id=?',
          [id],
        );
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

  interface HazardResult {
    id: number;
    assigneeId: number | null;
    assignedBy: number | null;
    assignedAt: string | null;
    status: string;
  }
  interface Detail {
    hazard: HazardResult;
    attempts: {
      rectification: { rectifierId: number; rectifierEmployeeNo: string };
      reinspection: { inspectorEmployeeNo: string } | null;
    }[];
  }

  async function fixture() {
    const permitId = await create();
    await call('APPROVER', 'post', `/permits/${permitId}/approve`)
      .send({
        result: 'RETURNED',
        opinion: '隐患',
        hazards: [
          { title: marker + '%_', description: '说明', severity: 'GENERAL' },
          { title: marker + 'second', description: '说明', severity: 'MAJOR' },
        ],
      })
      .expect(200);
    const records = await hazards.forPermit(permitId);
    return { permitId, id: records[0].id, second: records[1].id };
  }

  const assign = (
    id: number,
    assigneeId = ids.OTHER_WORKER,
    action = 'assign',
  ) =>
    call('SAFETY_MANAGER', 'post', `/hazards/${id}/${action}`).send({
      assigneeId,
    });

  const rectify = (id: number, role = 'OTHER_WORKER') =>
    call(role, 'post', `/hazards/${id}/rectifications`).send({
      content: '落实措施并完成整改',
    });
  const reinspect = (id: number, rectificationId: number, result = 'PASSED') =>
    call('SAFETY_MANAGER', 'post', `/hazards/${id}/reinspections`).send({
      rectificationId,
      result,
      opinion: '现场复查意见',
    });
  interface ClosureResponse {
    data: {
      hazard: HazardResult & { closedAt: string | null };
      rectification: { id: number; rectifierEmployeeNo: string };
      reinspection: { rectificationId: number; inspectorEmployeeNo: string };
    };
  }

  it('preserves two rounds, rejects stale/cross-hazard review and reuses pending queries', async () => {
    const { id, second, permitId } = await fixture();
    await assign(id).expect(200);
    await assign(second).expect(200);
    await rectify(id, 'WORKER').expect(403);
    await rectify(id, 'APPROVER').expect(403);
    await rectify(id, 'ADMIN').expect(403);
    const first = (await rectify(id).expect(201)).body as ClosureResponse;
    const firstId = first.data.rectification.id;
    expect(first.data.rectification.rectifierEmployeeNo).toBe(
      marker + 'OTHER_WORKER',
    );
    expect(first.data.hazard.status).toBe('PENDING_REINSPECTION');
    await rectify(id).expect(409);
    await assign(id, ids.WORKER, 'reassign').expect(409);
    const pending = await call(
      'SAFETY_MANAGER',
      'get',
      `/hazards?status=PENDING_REINSPECTION&permitId=${permitId}`,
    ).expect(200);
    expect((pending.body as { data: { total: number } }).data.total).toBe(1);
    const other = (await rectify(second).expect(201)).body as ClosureResponse;
    await reinspect(id, other.data.rectification.id).expect(409);
    const failed = (await reinspect(id, firstId, 'FAILED').expect(201))
      .body as ClosureResponse;
    expect(failed.data.hazard).toMatchObject({
      status: 'PENDING_RECTIFICATION',
      assigneeId: ids.OTHER_WORKER,
      closedAt: null,
    });
    await assign(id, ids.WORKER, 'reassign').expect(200);
    await rectify(id).expect(403);
    const next = (await rectify(id, 'WORKER').expect(201))
      .body as ClosureResponse;
    expect(next.data.rectification.id).not.toBe(firstId);
    await reinspect(id, firstId).expect(409);
    const passed = (await reinspect(id, next.data.rectification.id).expect(201))
      .body as ClosureResponse;
    expect(passed.data.hazard).toMatchObject({
      status: 'CLOSED',
      assigneeId: ids.WORKER,
    });
    expect(typeof passed.data.hazard.closedAt).toBe('string');
    expect(passed.data.reinspection).toMatchObject({
      rectificationId: next.data.rectification.id,
      inspectorEmployeeNo: marker + 'SAFETY_MANAGER',
    });
    await reinspect(id, next.data.rectification.id).expect(409);
    expect((await repository.find(permitId))!.status).toBe('RETURNED');
    const detail = (
      await call('SAFETY_MANAGER', 'get', `/hazards/${id}`).expect(200)
    ).body as { data: Detail };
    expect(detail.data.attempts).toHaveLength(2);
    expect(
      detail.data.attempts.every((attempt) => attempt.reinspection !== null),
    ).toBe(true);
    const former = (
      await call('OTHER_WORKER', 'get', `/hazards/${id}`).expect(200)
    ).body as { data: Detail };
    expect(former.data.attempts).toHaveLength(1);
  });

  it.each(['CANCELLED', 'TERMINATED', 'EXPIRED', 'SUSPENDED'])(
    'allows closure for %s without changing work or approvals',
    async (mode) => {
      let id: number, permitId: number;
      if (mode === 'CANCELLED' || mode === 'EXPIRED') {
        ({ id, permitId } = await fixture());
        if (mode === 'CANCELLED')
          await call('WORKER', 'post', `/permits/${permitId}/cancel`).expect(
            200,
          );
        else
          await db.execute(
            'UPDATE work_permits SET planned_start_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 2 DAY),planned_end_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE id=?',
            [permitId],
          );
      } else {
        permitId = await create();
        await approve(permitId).expect(200);
        await call('WORKER', 'post', `/permits/${permitId}/start`).expect(200);
        const response = await call('SAFETY_MANAGER', 'post', '/hazards')
          .send({
            permitId,
            title: '巡查',
            description: '描述',
            severity: 'GENERAL',
            suspendPermit: true,
            reason: '暂停',
          })
          .expect(201);
        id = (response.body as { data: { hazard: { id: number } } }).data.hazard
          .id;
        if (mode === 'TERMINATED')
          await call('SAFETY_MANAGER', 'post', `/permits/${permitId}/terminate`)
            .send({ reason: '终止' })
            .expect(200);
      }
      const before = await repository.find(permitId);
      const approvals = await db.execute<RowDataPacket[]>(
        'SELECT * FROM approval_records WHERE permit_id=? ORDER BY id',
        [permitId],
      );
      await assign(id).expect(200);
      const record = (await rectify(id).expect(201)).body as ClosureResponse;
      await reinspect(id, record.data.rectification.id).expect(201);
      expect(await repository.find(permitId)).toEqual(before);
      expect(
        await db.execute<RowDataPacket[]>(
          'SELECT * FROM approval_records WHERE permit_id=? ORDER BY id',
          [permitId],
        ),
      ).toEqual(approvals);
    },
  );

  it('serializes duplicate submissions and reviews', async () => {
    const { id } = await fixture();
    await assign(id).expect(200);
    const submitted = await Promise.all([rectify(id), rectify(id)]);
    expect(submitted.map((res) => res.status).sort()).toEqual([201, 409]);
    const record = submitted.find((res) => res.status === 201)!
      .body as ClosureResponse;
    const reviewed = await Promise.all([
      reinspect(id, record.data.rectification.id),
      reinspect(id, record.data.rectification.id, 'FAILED'),
    ]);
    expect(reviewed.map((res) => res.status).sort()).toEqual([201, 409]);
    const rows = await db.execute<RowDataPacket[]>(
      'SELECT rt.id,ri.id AS review_id FROM rectifications rt JOIN reinspection_records ri ON ri.rectification_id=rt.id WHERE rt.hazard_id=?',
      [id],
    );
    expect(rows).toHaveLength(1);
  });

  it('coordinates submission with reassignment without accepting the former assignee', async () => {
    const { id } = await fixture();
    await assign(id).expect(200);
    const results = await Promise.all([
      rectify(id),
      assign(id, ids.WORKER, 'reassign'),
    ]);
    if (results[0].status === 201) {
      expect(results[1].status).toBe(409);
      expect(await hazards.find(id)).toMatchObject({
        assigneeId: ids.OTHER_WORKER,
        status: 'PENDING_REINSPECTION',
      });
    } else {
      expect(results[0].status).toBe(404);
      expect(results[1].status).toBe(200);
      expect(await hazards.attempts(id)).toHaveLength(0);
      await rectify(id, 'WORKER').expect(201);
    }
  });

  it('coordinates closure with manual resume and never resumes automatically', async () => {
    const permitId = await create();
    await approve(permitId).expect(200);
    await call('WORKER', 'post', `/permits/${permitId}/start`).expect(200);
    const patrol = await call('SAFETY_MANAGER', 'post', '/hazards')
      .send({
        permitId,
        title: '隐患',
        description: '描述',
        severity: 'GENERAL',
        suspendPermit: true,
        reason: '暂停',
      })
      .expect(201);
    const id = (patrol.body as { data: { hazard: { id: number } } }).data.hazard
      .id;
    await assign(id).expect(200);
    const record = (await rectify(id).expect(201)).body as ClosureResponse;
    const [closed, resumed] = await Promise.all([
      reinspect(id, record.data.rectification.id),
      call('SAFETY_MANAGER', 'post', `/permits/${permitId}/resume`).send({
        reason: '现场确认恢复',
      }),
    ]);
    expect(closed.status).toBe(201);
    expect([200, 409]).toContain(resumed.status);
    expect((await repository.find(permitId))!.status).toBe(
      resumed.status === 200 ? 'IN_PROGRESS' : 'SUSPENDED',
    );
    expect(await hazards.find(id)).toMatchObject({ status: 'CLOSED' });
  });

  it.each(['rectification', 'reinspection'])(
    'rolls back history and state after %s write failure',
    async (step) => {
      const { id } = await fixture();
      await assign(id).expect(200);
      let rectificationId = 0;
      if (step === 'reinspection')
        rectificationId = (
          (await rectify(id).expect(201)).body as ClosureResponse
        ).data.rectification.id;
      const before = await hazards.find(id);
      const original = hazards.updateClosure.bind(hazards);
      const spy = jest
        .spyOn(hazards, 'updateClosure')
        .mockImplementationOnce(async (...args) => {
          await original(...args);
          throw new Error('injected closure failure');
        });
      try {
        if (step === 'rectification') await rectify(id).expect(500);
        else await reinspect(id, rectificationId).expect(500);
      } finally {
        spy.mockRestore();
      }
      expect(await hazards.find(id)).toEqual(before);
      const attempts = await hazards.attempts(id);
      if (step === 'rectification') expect(attempts).toHaveLength(0);
      else {
        expect(attempts).toHaveLength(1);
        expect(attempts[0].reinspection).toBeNull();
      }
    },
  );

  it('enforces query roles, scopes, title search, paging and personnel fields', async () => {
    const { id, permitId, second } = await fixture();
    await call('ADMIN', 'get', '/hazards').expect(403);
    await call('OTHER_WORKER', 'get', `/hazards/${id}`).expect(404);
    await call('OTHER_APPROVER', 'get', `/hazards/${id}`).expect(404);
    await call('APPROVER', 'get', `/hazards/${id}`).expect(200);
    await call('WORKER', 'get', `/hazards/${id}`).expect(200);
    await call('SAFETY_MANAGER', 'get', '/hazards?scope=assigned').expect(400);
    const result = await call(
      'SAFETY_MANAGER',
      'get',
      `/hazards?permitId=${permitId}&keyword=%25_&pageSize=1`,
    ).expect(200);
    expect(
      (
        result.body as {
          data: {
            total: number;
            items: { id: number; reporterEmployeeNo: string }[];
          };
        }
      ).data,
    ).toMatchObject({
      total: 1,
      items: [{ id, reporterEmployeeNo: marker + 'APPROVER' }],
    });
    await assign(id).expect(200);
    await assign(second, ids.WORKER).expect(200);
    const mine = await call(
      'OTHER_WORKER',
      'get',
      `/hazards?scope=assigned&permitId=${permitId}`,
    ).expect(200);
    expect(
      (mine.body as { data: { total: number; items: HazardResult[] } }).data,
    ).toMatchObject({ total: 1, items: [{ id }] });
    await call('WORKER', 'get', '/hazards/assignees').expect(403);
    const options = await call(
      'SAFETY_MANAGER',
      'get',
      `/hazards/assignees?keyword=${marker}&pageSize=100`,
    ).expect(200);
    expect(
      (
        options.body as {
          data: {
            items: { id: number; employeeNo: string; realName: string }[];
          };
        }
      ).data.items,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: ids.OTHER_WORKER,
          employeeNo: marker + 'OTHER_WORKER',
          realName: marker + 'OTHER_WORKER%_',
        }),
      ]),
    );
  });

  it('separates assignment and reassignment, preserves no-op metadata and work status', async () => {
    const { id, permitId } = await fixture();
    await assign(id, ids.WORKER, 'reassign').expect(409);
    await assign(id, ids.APPROVER).expect(400);
    await assign(id, 2147483647).expect(400);
    await call('WORKER', 'post', `/permits/${permitId}/cancel`).expect(200);
    const first = await assign(id).expect(200);
    expect((first.body as { data: HazardResult }).data).toMatchObject({
      status: 'PENDING_RECTIFICATION',
      assigneeId: ids.OTHER_WORKER,
    });
    await assign(id, ids.WORKER).expect(409);
    const same = await assign(id, ids.OTHER_WORKER, 'reassign').expect(200);
    expect((same.body as { data: HazardResult }).data).toEqual(
      (first.body as { data: HazardResult }).data,
    );
    await assign(id, ids.WORKER, 'reassign').expect(200);
    expect((await repository.find(permitId))!.status).toBe('CANCELLED');
    await db.execute(
      "UPDATE hazards SET status='PENDING_REINSPECTION' WHERE id=?",
      [id],
    );
    await assign(id, ids.OTHER_WORKER, 'reassign').expect(409);
    await db.execute(
      "UPDATE hazards SET status='CLOSED',closed_at=UTC_TIMESTAMP() WHERE id=?",
      [id],
    );
    await assign(id, ids.OTHER_WORKER, 'reassign').expect(409);
    await assign(2147483647).expect(404);
  });

  it('returns full history to authorized roles but only own attempts to a former rectifier', async () => {
    const { id } = await fixture();
    await assign(id).expect(200);
    const rectification = await db.execute<ResultSetHeader>(
      'INSERT INTO rectifications (hazard_id,rectifier_id,content) VALUES (?,?,?)',
      [id, ids.OTHER_WORKER, '本人历史'],
    );
    await db.execute(
      "INSERT INTO reinspection_records (rectification_id,inspector_id,result,opinion) VALUES (?,?,'FAILED','重新整改')",
      [rectification.insertId, ids.SAFETY_MANAGER],
    );
    await assign(id, ids.WORKER, 'reassign').expect(200);
    await db.execute(
      'INSERT INTO rectifications (hazard_id,rectifier_id,content) VALUES (?,?,?)',
      [id, ids.WORKER, '后续整改'],
    );
    const former = await call('OTHER_WORKER', 'get', `/hazards/${id}`).expect(
      200,
    );
    expect((former.body as { data: Detail }).data.attempts).toHaveLength(1);
    expect((former.body as { data: Detail }).data.attempts[0]).toMatchObject({
      rectification: {
        rectifierId: ids.OTHER_WORKER,
        rectifierEmployeeNo: marker + 'OTHER_WORKER',
      },
      reinspection: { inspectorEmployeeNo: marker + 'SAFETY_MANAGER' },
    });
    for (const role of ['SAFETY_MANAGER', 'WORKER', 'APPROVER']) {
      const response = await call(role, 'get', `/hazards/${id}`).expect(200);
      expect((response.body as { data: Detail }).data.attempts).toHaveLength(2);
    }
    const history = await call(
      'OTHER_WORKER',
      'get',
      `/hazards?scope=history&keyword=${marker}`,
    ).expect(200);
    expect(
      (history.body as { data: { items: HazardResult[] } }).data.items.map(
        (row) => row.id,
      ),
    ).toContain(id);
    const current = await call(
      'OTHER_WORKER',
      'get',
      `/hazards?scope=assigned&keyword=${marker}`,
    ).expect(200);
    expect(
      (current.body as { data: { items: HazardResult[] } }).data.items.map(
        (row) => row.id,
      ),
    ).not.toContain(id);
  });

  it('serializes simultaneous first assignments so exactly one succeeds', async () => {
    const { id } = await fixture();
    const results = await Promise.all([assign(id), assign(id, ids.WORKER)]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
  });

  it.each(['disable', 'role'])(
    'coordinates assignment with %s changes in both lock orders',
    async (mode) => {
      const { id } = await fixture();
      const target = ids.OTHER_WORKER;
      const roles = await db.execute<RowDataPacket[]>(
        "SELECT id FROM roles WHERE code='APPROVER'",
        [],
      );
      const workerRoles = await db.execute<RowDataPacket[]>(
        "SELECT id FROM roles WHERE code='WORKER'",
        [],
      );
      // Hold the user row until the competing operation is started; no timing sleeps.
      let release!: () => void;
      let locked!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const ready = new Promise<void>((resolve) => {
        locked = resolve;
      });
      const change = db.transaction(async (connection) => {
        await userRepository.lockUsers([target], connection);
        locked();
        await gate;
        await connection.execute(
          mode === 'disable'
            ? 'UPDATE users SET status=0 WHERE id=?'
            : 'UPDATE users SET role_id=? WHERE id=?',
          mode === 'disable' ? [target] : [roles[0].id as number, target],
        );
      });
      await ready;
      const pending = assign(id).then((response) => response);
      release();
      await change;
      await expect(pending).resolves.toMatchObject({ status: 400 });
      await db.execute('UPDATE users SET status=1,role_id=? WHERE id=?', [
        workerRoles[0].id as number,
        target,
      ]);
      let releaseAssignment!: () => void;
      let assignmentLocked!: () => void;
      const assignmentGate = new Promise<void>((resolve) => {
        releaseAssignment = resolve;
      });
      const assignmentReady = new Promise<void>((resolve) => {
        assignmentLocked = resolve;
      });
      const originalLock = userRepository.lockUsers.bind(userRepository);
      const lockSpy = jest
        .spyOn(userRepository, 'lockUsers')
        .mockImplementation(async (userIds, connection) => {
          await originalLock(userIds, connection);
          if (userIds.includes(ids.SAFETY_MANAGER)) {
            assignmentLocked();
            await assignmentGate;
          }
        });
      try {
        const assigning = assign(id).then((response) => response);
        await assignmentReady;
        const updating = call('ADMIN', 'patch', `/users/${target}`)
          .send(
            mode === 'disable'
              ? { status: 0 }
              : { roleId: roles[0].id as number },
          )
          .then((response) => response);
        releaseAssignment();
        expect((await assigning).status).toBe(200);
        expect((await updating).status).toBe(409);
      } finally {
        releaseAssignment();
        lockSpy.mockRestore();
      }
    },
  );

  it('rolls back a failed assignment and preserves existing registration flows', async () => {
    const { id } = await fixture();
    const original = hazards.assign.bind(hazards);
    const spy = jest
      .spyOn(hazards, 'assign')
      .mockImplementationOnce(async (...args) => {
        await original(...args);
        throw new Error('injected assignment failure');
      });
    try {
      await assign(id).expect(500);
    } finally {
      spy.mockRestore();
    }
    expect(await hazards.find(id)).toMatchObject({
      status: 'UNASSIGNED',
      assigneeId: null,
      assignedBy: null,
      assignedAt: null,
    });
    const permitId = await create();
    await approve(permitId).expect(200);
    await call('WORKER', 'post', `/permits/${permitId}/start`).expect(200);
    const response = await call('SAFETY_MANAGER', 'post', '/hazards')
      .send({ permitId, title: '巡查', description: '说明', severity: 'MAJOR' })
      .expect(201);
    expect(
      (
        response.body as {
          data: { hazard: { source: string; status: string } };
        }
      ).data.hazard,
    ).toMatchObject({ source: 'WORK_PATROL', status: 'UNASSIGNED' });
  });
});
