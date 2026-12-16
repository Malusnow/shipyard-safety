import { HttpException, INestApplication, Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service';
import { UsersModule } from '../src/modules/users/users.module';
import { UsersService } from '../src/modules/users/users.service';

const body = (response: { body: unknown }) =>
  response.body as { code: string; data: unknown };

const row = {
  id: 1,
  employee_no: 'admin',
  real_name: '管理员',
  role_id: 4,
  role_code: 'ADMIN',
  role_name: '管理员',
  status: 1,
  created_at: new Date(),
  updated_at: new Date(),
};

describe('Users API', () => {
  let app: INestApplication<App>;
  let token: string;
  const execute = jest.fn();
  const users = {
    list: jest.fn(),
    roles: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    resetPassword: jest.fn(),
  };
  const get = (path: string) =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${token}`);
  const patch = (body: object, path = '/api/users/2') =>
    request(app.getHttpServer())
      .patch(path)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'users-test-secret' })],
        }),
        UsersModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue({ execute })
      .overrideProvider(UsersService)
      .useValue(users)
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    token = await module.get(JwtService).signAsync({ sub: 1 });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    execute.mockResolvedValue([row]);
    users.list.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });
    users.roles.mockResolvedValue([]);
    users.create.mockResolvedValue({ id: 2 });
    users.update.mockResolvedValue({ id: 2 });
    users.resetPassword.mockResolvedValue(null);
  });

  afterAll(async () => {
    await app.close();
  });

  it('requires authentication', async () => {
    expect(
      body(await request(app.getHttpServer()).get('/api/users').expect(401))
        .code,
    ).toBe('UNAUTHORIZED');
  });

  it.each(['/api/users', '/api/roles'])(
    'rejects non-admins: %s',
    async (path) => {
      execute.mockResolvedValue([{ ...row, role_code: 'WORKER' }]);
      expect(body(await get(path).expect(403)).code).toBe('FORBIDDEN');
    },
  );

  it('parses query parameters including status zero', async () => {
    await get(
      '/api/users?page=2&pageSize=5&status=0&roleId=1&keyword=test',
    ).expect(200);
    expect(users.list).toHaveBeenCalledWith({
      page: 2,
      pageSize: 5,
      status: 0,
      roleId: 1,
      keyword: 'test',
    });
  });

  it.each([
    'page=0',
    'pageSize=101',
    'page=1.5',
    'status=2',
    'status=',
    'status=%20',
    'status=0&status=1',
    'page=1e0',
    'roleId=x',
    'unknown=1',
    'keyword=%20',
  ])('rejects invalid query: %s', async (query) => {
    expect(body(await get(`/api/users?${query}`).expect(400)).code).toBe(
      'VALIDATION_ERROR',
    );
    expect(users.list).not.toHaveBeenCalled();
  });

  it('returns roles', async () => {
    expect(body(await get('/api/roles').expect(200)).data).toEqual([]);
  });

  it('creates users with 201', async () => {
    await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        employeeNo: 'test',
        realName: '测试',
        roleId: 1,
        password: 'test-password',
      })
      .expect(201);
    expect(users.create).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ employeeNo: 'test' }),
    );
  });

  it.each([
    { realName: null },
    { roleId: '1' },
    { status: null },
    { employeeNo: 'changed' },
    { status: true },
    { realName: ' ' },
  ])('rejects invalid patch: %j', async (body) => {
    await patch(body).expect(400);
    expect(users.update).not.toHaveBeenCalled();
  });

  it.each(['0', '-1', '1.5', 'abc', '2147483648'])(
    'rejects invalid ID: %s',
    async (id) => {
      await patch({ status: 0 }, `/api/users/${id}`).expect(400);
    },
  );

  it('passes identity and allowed fields', async () => {
    await patch({ status: 0, realName: '姓名' }).expect(200);
    expect(users.update).toHaveBeenCalledWith(1, 2, {
      status: 0,
      realName: '姓名',
    });
  });

  it.each(['short', ' '.repeat(8), '密'.repeat(25)])(
    'rejects invalid password',
    async (newPassword) => {
      await patch({ newPassword }, '/api/users/2/password').expect(400);
    },
  );

  it('returns null after password reset', async () => {
    expect(
      body(
        await patch(
          { newPassword: 'new-password' },
          '/api/users/2/password',
        ).expect(200),
      ).data,
    ).toBeNull();
  });

  it.each([
    { code: 'ER_DUP_ENTRY', expected: 'DUPLICATE' },
    { code: 'ER_LOCK_DEADLOCK', expected: 'CONFLICT' },
    { code: 'ER_LOCK_WAIT_TIMEOUT', expected: 'CONFLICT' },
  ])('maps database conflicts: %j', async ({ code, expected }) => {
    users.update.mockRejectedValueOnce({ code, sql: 'secret SQL' });
    const response = await patch({ status: 0 }).expect(409);
    expect(body(response).code).toBe(expected);
    expect(JSON.stringify(response.body)).not.toContain('secret');
  });

  it.each([
    {
      exception: new HttpException('参数错误', 400),
      status: 400,
      code: 'VALIDATION_ERROR',
      message: '参数错误',
    },
    {
      exception: new HttpException(
        { code: 'IN_USE', message: '存在责任任务' },
        409,
      ),
      status: 409,
      code: 'IN_USE',
      message: '存在责任任务',
    },
    {
      exception: new HttpException('用户不存在', 404),
      status: 404,
      code: 'NOT_FOUND',
      message: '用户不存在',
    },
    {
      exception: new HttpException({ code: 123, message: ['参数错误'] }, 400),
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Http Exception',
    },
    {
      exception: new HttpException('其他错误', 418),
      status: 418,
      code: 'INTERNAL_ERROR',
      message: '其他错误',
    },
    {
      exception: new HttpException(
        { code: 'SECRET', message: 'secret SQL' },
        503,
      ),
      status: 503,
      code: 'INTERNAL_ERROR',
      message: '服务端异常',
    },
    {
      exception: { code: 'UNKNOWN_DB_ERROR', sql: 'secret SQL' },
      status: 500,
      code: 'INTERNAL_ERROR',
      message: '服务端异常',
    },
    {
      exception: null,
      status: 500,
      code: 'INTERNAL_ERROR',
      message: '服务端异常',
    },
    {
      exception: 'secret SQL',
      status: 500,
      code: 'INTERNAL_ERROR',
      message: '服务端异常',
    },
  ])(
    'preserves exception conversion and logging: $status/$code',
    async ({ exception, status, code, message }) => {
      const log = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      try {
        users.list.mockRejectedValueOnce(exception);
        expect((await get('/api/users').expect(status)).body).toEqual({
          code,
          message,
          data: null,
        });
        if (status >= 500)
          expect(log).toHaveBeenCalledWith('API 请求发生服务端异常');
        else expect(log).not.toHaveBeenCalled();
      } finally {
        log.mockRestore();
      }
    },
  );

  it('hides server details', async () => {
    users.list.mockRejectedValueOnce(new Error('secret SQL'));
    expect((await get('/api/users').expect(500)).body).toEqual({
      code: 'INTERNAL_ERROR',
      message: '服务端异常',
      data: null,
    });
  });
});
