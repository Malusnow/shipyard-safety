import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service';
import { PermitsModule } from '../src/modules/permits/permits.module';
import { HazardsService } from '../src/modules/hazards/hazards.service';
import { PermitsService } from '../src/modules/permits/permits.service';

const input = {
  workTypeId: 1,
  locationId: 1,
  title: '申请',
  description: '说明',
  safetyMeasures: '措施',
  plannedStartAt: '2099-01-01T00:00:00+08:00',
  plannedEndAt: '2099-01-02T00:00:00+08:00',
};

describe('Permits HTTP boundary', () => {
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
  const patrol = { create: jest.fn() };
  const db = { execute: jest.fn() };
  const service = {
    execute: jest.fn(),
    create: jest.fn(),
    list: jest.fn(),
    detail: jest.fn(),
    edit: jest.fn(),
    approve: jest.fn(),
    mine: jest.fn(),
    withdraw: jest.fn(),
    cancel: jest.fn(),
    resubmit: jest.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'permit-test' })],
        }),
        PermitsModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue(db)
      .overrideProvider(HazardsService)
      .useValue(patrol)
      .overrideProvider(PermitsService)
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
      [method](`/api/permits${path}`)
      .set('Authorization', `Bearer ${token}`);

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/api/permits').expect(401);
  });

  it.each(['ADMIN', 'APPROVER', 'SAFETY_MANAGER'])(
    'rejects create by %s',
    async (role) => {
      db.execute.mockResolvedValue([{ ...actor, role_code: role }]);
      await call('post').send(input).expect(403);
      expect(service.create).not.toHaveBeenCalled();
    },
  );

  it('creates with authenticated identity and timezone input', async () => {
    await call('post').send(input).expect(201);
    expect(service.create).toHaveBeenCalledWith(
      1,
      expect.objectContaining(input),
    );
  });

  it.each([
    { applicantId: 2 },
    { status: 'APPROVED' },
    { title: ' ' },
    { workTypeId: '1' },
    { plannedEndAt: '2099-01-02T00:00:00' },
    { plannedEndAt: '2099-02-30T00:00:00Z' },
    { description: null },
  ])('rejects create fields %j', async (change) => {
    await call('post')
      .send({ ...input, ...change })
      .expect(400);
    expect(service.create).not.toHaveBeenCalled();
  });

  it.each([
    { workTypeId: 2 },
    { locationId: 2 },
    { title: null },
    { plannedStartAt: 'invalid' },
  ])('rejects edit fields %j', async (body) => {
    await call('patch', '/2').send(body).expect(400);
  });

  it.each([
    '/0',
    '/1.5',
    '/abc',
    '?pageSize=101',
    '?page=1.5',
    '?status=OTHER',
    '?unknown=1',
  ])('rejects path/query %s', async (path) => {
    await call('get', path).expect(400);
  });

  it('passes pagination and independent filters', async () => {
    await call('get', '?keyword=%25_&workTypeId=2&locationId=3&page=2').expect(
      200,
    );
    expect(service.list).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1 }),
      expect.objectContaining({
        keyword: '%_',
        workTypeId: 2,
        locationId: 3,
        page: 2,
        pageSize: 20,
      }),
    );
  });

  it.each(['withdraw', 'cancel', 'resubmit'])(
    'accepts empty %s body and rejects server fields',
    async (action) => {
      await call('post', `/2/${action}`).send({}).expect(200);
      await call('post', `/2/${action}`)
        .send({ status: 'PENDING' })
        .expect(400);
    },
  );

  it.each([
    { result: 'RETURNED', opinion: ' ' },
    { result: 'OTHER', opinion: '意见' },
    { result: 'RETURNED', opinion: '意见', hazards: null },
    {
      result: 'RETURNED',
      opinion: '意见',
      hazards: [{ title: '隐患', description: '描述', severity: 'OTHER' }],
    },
    {
      result: 'RETURNED',
      opinion: '意见',
      hazards: [
        {
          title: '隐患',
          description: '描述',
          severity: 'GENERAL',
          locationId: 9,
        },
      ],
    },
  ])('validates nested approval %j', async (body) => {
    db.execute.mockResolvedValue([{ ...actor, role_code: 'APPROVER' }]);
    await call('post', '/2/approve').send(body).expect(400);
  });

  it('allows approvals history only for approvers', async () => {
    await request(app.getHttpServer())
      .get('/api/approvals/mine')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    db.execute.mockResolvedValue([{ ...actor, role_code: 'APPROVER' }]);
    await request(app.getHttpServer())
      .get('/api/approvals/mine?result=RETURNED')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });

  it('exposes execution but restricts patrol to safety managers', async () => {
    await call('post', '/2/start').expect(200);
    await request(app.getHttpServer())
      .post('/api/hazards')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(403);
  });

  it.each([false, 'true', 1, null, undefined])(
    'requires explicit site clearance %s',
    async (siteCleared) => {
      await call('post', '/2/complete').send({ siteCleared }).expect(400);
    },
  );

  it('accepts clearance and rejects extra action fields', async () => {
    await call('post', '/2/complete').send({ siteCleared: true }).expect(200);
    await call('post', '/2/start').send({ status: 'IN_PROGRESS' }).expect(400);
  });

  it.each(['suspend', 'resume', 'terminate'])(
    'requires safety manager and reason for %s',
    async (action) => {
      await call('post', `/2/${action}`).send({ reason: '原因' }).expect(403);
      db.execute.mockResolvedValue([{ ...actor, role_code: 'SAFETY_MANAGER' }]);
      await call('post', `/2/${action}`).send({ reason: ' ' }).expect(400);
      await call('post', `/2/${action}`).send({ reason: '原因' }).expect(200);
    },
  );

  it.each([
    {},
    { permitId: null },
    { permitId: '2' },
    { locationId: 1 },
    { source: 'APPROVAL' },
    { suspendPermit: true },
    { suspendPermit: null },
  ])('rejects invalid patrol %j', async (change) => {
    db.execute.mockResolvedValue([{ ...actor, role_code: 'SAFETY_MANAGER' }]);
    await request(app.getHttpServer())
      .post('/api/hazards')
      .set('Authorization', `Bearer ${token}`)
      .send({
        permitId: 2,
        title: '隐患',
        description: '描述',
        severity: 'GENERAL',
        ...change,
        ...(Object.keys(change).length === 0 ? { permitId: undefined } : {}),
      })
      .expect(400);
    expect(patrol.create).not.toHaveBeenCalled();
  });

  it('accepts explicit patrol suspension', async () => {
    db.execute.mockResolvedValue([{ ...actor, role_code: 'SAFETY_MANAGER' }]);
    const body = {
      permitId: 2,
      title: '隐患',
      description: '描述',
      severity: 'MAJOR',
      suspendPermit: true,
      reason: '原因',
    };
    await request(app.getHttpServer())
      .post('/api/hazards')
      .set('Authorization', `Bearer ${token}`)
      .send(body)
      .expect(201);
    expect(patrol.create).toHaveBeenCalledWith(
      1,
      expect.objectContaining(body),
    );
  });
});
