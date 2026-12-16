import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hash } from 'bcryptjs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service';
import { AuthModule } from '../src/modules/auth/auth.module';

const password = 'test-password';

const user = {
  id: 1,
  employeeNo: 'admin',
  realName: '系统管理员',
  roleId: 4,
  roleCode: 'ADMIN',
  roleName: '系统管理员',
  status: 1,
  createdAt: '2026-12-14T00:00:00.000Z',
  updatedAt: '2026-12-14T00:00:00.000Z',
};

describe('POST /api/auth/login', () => {
  let app: INestApplication<App>;
  let passwordHash: string;
  const execute = jest.fn();
  const row = () => ({
    id: 1,
    employee_no: 'admin',
    password_hash: passwordHash,
    real_name: '系统管理员',
    role_id: 4,
    role_code: 'ADMIN',
    role_name: '系统管理员',
    status: 1,
    created_at: new Date(user.createdAt),
    updated_at: new Date(user.updatedAt),
  });
  const login = (body: object = { employeeNo: 'admin', password }) =>
    request(app.getHttpServer()).post('/api/auth/login').send(body);

  beforeAll(async () => {
    passwordHash = await hash(password, 4);
  });

  beforeEach(async () => {
    execute.mockReset().mockResolvedValue([row()]);
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'login-test-secret' })],
        }),
        AuthModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue({ execute })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns the contracted user and a signed one-hour JWT without the hash', async () => {
    const response = await login().expect(200);
    const body = response.body as {
      code: string;
      message: string;
      data: { accessToken: string; expiresIn: number; user: typeof user };
    };
    expect(body).toEqual({
      code: 'OK',
      message: '成功',
      data: {
        accessToken: expect.any(String) as string,
        expiresIn: 3600,
        user,
      },
    });
    const claims = app
      .get(JwtService)
      .verify<{ sub: number; iat: number; exp: number }>(body.data.accessToken);
    expect(claims.sub).toBe(1);
    expect(claims.exp - claims.iat).toBe(3600);
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining('WHERE u.employee_no = ?'),
      ['admin'],
    );
    expect(JSON.stringify(body)).not.toContain(passwordHash);
  });

  it.each(['missing', 'wrong-password', 'disabled'])(
    'rejects %s using the same error',
    async (scenario) => {
      if (scenario === 'missing') execute.mockResolvedValue([]);
      if (scenario === 'disabled')
        execute.mockResolvedValue([{ ...row(), status: 0 }]);
      const response = await login({
        employeeNo: 'admin',
        password:
          scenario === 'wrong-password' ? 'incorrect-password' : password,
      }).expect(401);
      expect(response.body).toEqual({
        code: 'UNAUTHORIZED',
        message: '工号或密码错误，或账号已停用',
        data: null,
      });
    },
  );

  it.each([
    {},
    { employeeNo: 'admin' },
    { employeeNo: ' ', password },
    { employeeNo: 'a'.repeat(33), password },
    { employeeNo: 123, password },
    { employeeNo: 'admin', password: 'short' },
    { employeeNo: 'admin', password: ' '.repeat(8) },
    { employeeNo: 'admin', password: '密'.repeat(25) },
    { employeeNo: 'admin', password, roleId: 4 },
  ])('rejects invalid input before querying: %j', async (body) => {
    const response = await login(body).expect(400);
    expect(response.body).toEqual({
      code: 'VALIDATION_ERROR',
      message: '登录参数不合法',
      data: null,
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it('allows exactly 72 UTF-8 bytes', async () => {
    const multibytePassword = '密'.repeat(24);
    execute.mockResolvedValue([
      { ...row(), password_hash: await hash(multibytePassword, 4) },
    ]);
    await login({ employeeNo: 'admin', password: multibytePassword }).expect(
      200,
    );
  });

  it('hides database error details', async () => {
    execute.mockRejectedValue(new Error('SQL and secret details'));
    const response = await login().expect(500);
    expect(response.body).toEqual({
      code: 'INTERNAL_ERROR',
      message: '服务端异常',
      data: null,
    });
  });

  it('limits requests by IP and allows requests after the window', async () => {
    execute.mockResolvedValue([]);
    for (let i = 0; i < 10; i++) await login().expect(401);
    const response = await login().expect(429);
    expect(response.body).toEqual({
      code: 'TOO_MANY_REQUESTS',
      message: '登录请求过于频繁，请稍后重试',
      data: null,
    });
    expect(execute).toHaveBeenCalledTimes(10);
    const dateSpy = jest
      .spyOn(Date, 'now')
      .mockReturnValue(Date.now() + 60_001);
    try {
      await login().expect(401);
    } finally {
      dateSpy.mockRestore();
    }
  });
});
