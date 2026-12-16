import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { compare, hash } from 'bcryptjs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service';
import { AuthModule } from '../src/modules/auth/auth.module';

describe('PATCH /api/auth/password', () => {
  let app: INestApplication<App>;
  let token: string;
  let passwordHash: string;
  const execute = jest.fn();
  const connection = { execute: jest.fn() };
  const transaction = jest.fn(
    async (work: (value: typeof connection) => Promise<void>) =>
      work(connection),
  );
  const change = (body: object) =>
    request(app.getHttpServer())
      .patch('/api/auth/password')
      .auth(token, { type: 'bearer' })
      .send(body);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'password-test-secret' })],
        }),
        AuthModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue({ execute, transaction })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    token = app.get(JwtService).sign({ sub: 7 });
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    passwordHash = await hash('old-password', 4);
    execute.mockImplementation(() =>
      Promise.resolve([
        {
          id: 7,
          employee_no: 'test',
          password_hash: passwordHash,
          real_name: '测试',
          role_id: 1,
          role_code: 'WORKER',
          role_name: '作业人员',
          status: 1,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]),
    );
    connection.execute.mockImplementation(
      (sql: string, values: (string | number)[]) => {
        if (sql.startsWith('SELECT'))
          return Promise.resolve([
            [{ id: 7, status: 1, password_hash: passwordHash }],
          ]);
        passwordHash = values[0] as string;
        return Promise.resolve([{ affectedRows: 1 }]);
      },
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('updates only the authenticated account and keeps its token valid', async () => {
    await change({
      oldPassword: 'old-password',
      newPassword: 'new-password',
    }).expect(200, { code: 'OK', message: '成功', data: null });
    expect(await compare('new-password', passwordHash)).toBe(true);
    expect(passwordHash.startsWith('$2b$12$')).toBe(true);
    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining('FOR UPDATE'),
      [7],
    );
    expect(connection.execute).toHaveBeenLastCalledWith(
      expect.stringContaining('UPDATE users'),
      [passwordHash, 7],
    );
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .auth(token, { type: 'bearer' })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ employeeNo: 'test', password: 'new-password' })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ employeeNo: 'test', password: 'old-password' })
      .expect(401);
  });

  it.each([
    ['wrong-password', 'new-password', 'OLD_PASSWORD_INCORRECT'],
    ['old-password', 'old-password', 'PASSWORD_UNCHANGED'],
  ])(
    'rejects business error without 401: %s',
    async (oldPassword, newPassword, code) => {
      const original = passwordHash;
      const response = await change({ oldPassword, newPassword }).expect(400);
      expect((response.body as { code: string }).code).toBe(code);
      expect(passwordHash).toBe(original);
      expect(connection.execute).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    {},
    { oldPassword: 'old-password', newPassword: 'short' },
    { oldPassword: 'old-password', newPassword: '密'.repeat(25) },
    { oldPassword: 'old-password', newPassword: ' '.repeat(8) },
    { oldPassword: 'old-password', newPassword: 'new-password', id: 8 },
  ])('rejects invalid input %j', async (body) => {
    await change(body).expect(400);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects a user disabled after guard authentication', async () => {
    connection.execute.mockResolvedValue([
      [{ id: 7, status: 0, password_hash: passwordHash }],
    ]);
    await change({
      oldPassword: 'old-password',
      newPassword: 'new-password',
    }).expect(401);
  });

  it('maps lock conflicts to 409', async () => {
    connection.execute.mockRejectedValue({ code: 'ER_LOCK_WAIT_TIMEOUT' });
    const response = await change({
      oldPassword: 'old-password',
      newPassword: 'new-password',
    }).expect(409);
    expect((response.body as { code: string }).code).toBe('CONFLICT');
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .patch('/api/auth/password')
      .send({ oldPassword: 'old-password', newPassword: 'new-password' })
      .expect(401);
    expect(transaction).not.toHaveBeenCalled();
  });
});
