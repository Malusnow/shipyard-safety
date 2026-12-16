import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service';
import { HazardsModule } from '../src/modules/hazards/hazards.module';
import { HazardsService } from '../src/modules/hazards/hazards.service';

describe('Hazards HTTP boundary', () => {
  let app: INestApplication<App>, token: string;
  const actor = {
    id: 1,
    employee_no: 'worker',
    real_name: '人员',
    role_id: 1,
    role_code: 'WORKER',
    role_name: '作业人员',
    status: 1,
    created_at: new Date(),
    updated_at: new Date(),
  };

  const db = { execute: jest.fn() };
  const service = {
    create: jest.fn(),
    list: jest.fn(),
    detail: jest.fn(),
    assignees: jest.fn(),
    assign: jest.fn(),
    rectify: jest.fn(),
    reinspect: jest.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'permit-test' })],
        }),
        HazardsModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue(db)
      .overrideProvider(HazardsService)
      .useValue(service)
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    token = await module.get(JwtService).signAsync({ sub: 1 });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    db.execute.mockResolvedValue([actor]);
    service.create.mockResolvedValue({ id: 2 });
  });

  afterAll(async () => {
    await app.close();
  });
  const call = (method: 'get' | 'post' | 'patch', path = '') =>
    request(app.getHttpServer())
      [method](`/api/hazards${path}`)
      .set('Authorization', `Bearer ${token}`);

  it('requires authentication and rejects administrator business access', async () => {
    await request(app.getHttpServer()).get('/api/hazards').expect(401);
    db.execute.mockResolvedValue([{ ...actor, role_code: 'ADMIN' }]);
    await call('get').expect(403);
    await call('get', '/1').expect(403);
  });

  it.each(['WORKER', 'APPROVER', 'SAFETY_MANAGER'])(
    'allows %s queries',
    async (role) => {
      db.execute.mockResolvedValue([{ ...actor, role_code: role }]);
      await call('get', '?scope=assigned&page=2&pageSize=10').expect(200);
      expect(service.list).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1 }),
        expect.objectContaining({ page: 2, pageSize: 10, scope: 'assigned' }),
      );
      await call('get', '/1').expect(200);
    },
  );

  it.each(['WORKER', 'APPROVER', 'ADMIN'])(
    'rejects %s assignment and personnel queries',
    async (role) => {
      db.execute.mockResolvedValue([{ ...actor, role_code: role }]);
      await call('post', '/1/assign').send({ assigneeId: 2 }).expect(403);
      await call('post', '/1/reassign').send({ assigneeId: 2 }).expect(403);
      await call('get', '/assignees').expect(403);
    },
  );

  it('routes assignees before the id route and separates assignment actions', async () => {
    db.execute.mockResolvedValue([{ ...actor, role_code: 'SAFETY_MANAGER' }]);
    await call('get', '/assignees?keyword=姓名').expect(200);
    expect(service.assignees).toHaveBeenCalledWith(
      expect.objectContaining({ keyword: '姓名' }),
    );
    expect(service.detail).not.toHaveBeenCalled();
    await call('post', '/1/assign').send({ assigneeId: 2 }).expect(200);
    expect(service.assign).toHaveBeenLastCalledWith(1, 1, 2);
    await call('post', '/1/reassign').send({ assigneeId: 3 }).expect(200);
    expect(service.assign).toHaveBeenLastCalledWith(1, 1, 3, true);
  });

  it.each([
    '?page=0',
    '?pageSize=101',
    '?page=1.5',
    '?status=bad',
    '?severity=bad',
    '?scope=bad',
    '?permitId=0',
    '?locationId=-1',
    '?keyword=',
    '?assigneeId=2',
  ])('rejects invalid query %s', async (query) => {
    await call('get', query).expect(400);
    expect(service.list).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { assigneeId: 0 },
    { assigneeId: '2' },
    { assigneeId: null },
    { assigneeId: 2, status: 'CLOSED' },
  ])('rejects assignment body %j', async (body) => {
    db.execute.mockResolvedValue([{ ...actor, role_code: 'SAFETY_MANAGER' }]);
    await call('post', '/1/assign').send(body).expect(400);
    await call('post', '/1/reassign').send(body).expect(400);
    expect(service.assign).not.toHaveBeenCalled();
  });

  it.each(['WORKER', 'APPROVER', 'SAFETY_MANAGER', 'ADMIN'])(
    'enforces closure action roles for %s',
    async (role) => {
      db.execute.mockResolvedValue([{ ...actor, role_code: role }]);
      await call('post', '/1/rectifications')
        .send({ content: '整改完成' })
        .expect(role === 'WORKER' ? 201 : 403);
      await call('post', '/1/reinspections')
        .send({ rectificationId: 2, result: 'PASSED', opinion: '通过' })
        .expect(role === 'SAFETY_MANAGER' ? 201 : 403);
    },
  );

  it.each([
    {},
    { content: null },
    { content: '  ' },
    { content: 1 },
    { content: 'a'.repeat(10001) },
    { content: '完成', rectifierId: 2 },
    { content: '完成', status: 'CLOSED' },
  ])('rejects rectification body %j', async (body) => {
    await call('post', '/1/rectifications').send(body).expect(400);
    expect(service.rectify).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { rectificationId: 0, result: 'PASSED', opinion: '意见' },
    { rectificationId: '2', result: 'PASSED', opinion: '意见' },
    { rectificationId: 2, result: 'BAD', opinion: '意见' },
    { rectificationId: 2, result: 'FAILED', opinion: ' ' },
    { rectificationId: 2, result: 'PASSED', opinion: null },
    { rectificationId: 2, result: 'PASSED', opinion: 'a'.repeat(10001) },
    { rectificationId: 2, result: 'PASSED', opinion: '意见', inspectorId: 1 },
  ])('rejects reinspection body %j', async (body) => {
    db.execute.mockResolvedValue([{ ...actor, role_code: 'SAFETY_MANAGER' }]);
    await call('post', '/1/reinspections').send(body).expect(400);
    expect(service.reinspect).not.toHaveBeenCalled();
  });

  it('passes closure identity and DTO and rejects invalid paths', async () => {
    service.rectify.mockResolvedValue({
      hazard: { id: 1 },
      rectification: { id: 2 },
    });
    const response = await call('post', '/1/rectifications')
      .send({ content: '完成' })
      .expect(201);
    expect(response.body).toEqual({
      code: 'OK',
      message: '成功',
      data: { hazard: { id: 1 }, rectification: { id: 2 } },
    });
    expect(service.rectify).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1 }),
      1,
      expect.objectContaining({ content: '完成' }),
    );
    await call('post', '/bad/rectifications')
      .send({ content: '完成' })
      .expect(400);
    db.execute.mockResolvedValue([{ ...actor, role_code: 'SAFETY_MANAGER' }]);
    await call('post', '/1/reinspections')
      .send({ rectificationId: 2, result: 'FAILED', opinion: '重做' })
      .expect(201);
    expect(service.reinspect).toHaveBeenCalledWith(
      1,
      1,
      expect.objectContaining({
        rectificationId: 2,
        result: 'FAILED',
        opinion: '重做',
      }),
    );
    await call('post', '/0/reinspections')
      .send({ rectificationId: 2, result: 'FAILED', opinion: '重做' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/hazards/1/rectifications')
      .send({ content: '完成' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/hazards/1/reinspections')
      .send({ rectificationId: 2, result: 'PASSED', opinion: '通过' })
      .expect(401);
  });

  it('rejects invalid ids', async () => {
    await call('get', '/invalid').expect(400);
  });
});
