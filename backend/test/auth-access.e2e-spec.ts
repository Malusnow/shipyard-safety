import {
  Controller,
  Get,
  INestApplication,
  Module,
  UseGuards,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { Roles } from '../src/common/decorators/roles.decorator';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { DatabaseService } from '../src/database/database.service';
import { AuthModule } from '../src/modules/auth/auth.module';

// 仅在测试模块注册，用于验证后续业务模块直接复用 Guard。
@Controller('access-test')
@UseGuards(JwtAuthGuard, RolesGuard)
class AccessController {
  @Get('authenticated')
  authenticated() {
    return { code: 'OK' };
  }

  @Get('admin')
  @Roles('ADMIN')
  admin() {
    return { code: 'OK' };
  }
}

@Module({ imports: [AuthModule], controllers: [AccessController] })
class AccessModule {}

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

const row = {
  id: user.id,
  employee_no: user.employeeNo,
  real_name: user.realName,
  role_id: user.roleId,
  role_code: user.roleCode,
  role_name: user.roleName,
  status: user.status,
  created_at: new Date(user.createdAt),
  updated_at: new Date(user.updatedAt),
};

describe('JWT authentication and roles', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;
  let token: string;
  const execute = jest.fn();
  const get = (path = '/api/auth/me', credential = token) =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${credential}`);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'auth-access-test-secret' })],
        }),
        AccessModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue({ execute })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    jwt = app.get(JwtService);
    token = await jwt.signAsync({ sub: 1 });
  });

  beforeEach(() => {
    execute.mockReset().mockResolvedValue([row]);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the current user without querying the password hash', async () => {
    const response = await get().expect(200);
    expect(response.body).toEqual({ code: 'OK', message: '成功', data: user });
    const [sql, values] = execute.mock.calls[0] as [string, number[]];
    expect(sql).toContain('WHERE u.id = ?');
    expect(sql).not.toContain('password_hash');
    expect(values).toEqual([1]);
  });

  it('rejects missing or malformed authorization', async () => {
    for (const authorization of [
      '',
      `Basic ${token}`,
      `Bearer ${token} extra`,
    ]) {
      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', authorization)
        .expect(401);
      expect(response.body).toEqual({
        code: 'UNAUTHORIZED',
        message: '登录凭据无效或已过期',
        data: null,
      });
    }
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects invalid signatures, expired tokens and invalid subjects', async () => {
    const tokens = [
      'invalid-token',
      await jwt.signAsync({ sub: 1 }, { secret: 'wrong-secret' }),
      await jwt.signAsync({ sub: 1 }, { expiresIn: -1 }),
      await jwt.signAsync({}),
      await jwt.signAsync({ sub: '1' }),
      await jwt.signAsync({ sub: 0 }),
      await jwt.signAsync({ sub: 1.5 }),
    ];
    for (const credential of tokens) {
      const response = await get('/api/auth/me', credential).expect(401);
      expect(response.body).toMatchObject({ code: 'UNAUTHORIZED', data: null });
    }
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([{ rows: [] }, { rows: [{ ...row, status: 0 }] }])(
    'rejects missing or disabled users: %j',
    async ({ rows }) => {
      execute.mockResolvedValue(rows);
      const response = await get().expect(401);
      expect(response.body).toEqual({
        code: 'UNAUTHORIZED',
        message: '用户不存在或账号已停用',
        data: null,
      });
    },
  );

  it('allows authenticated users when roles are not declared', async () => {
    execute.mockResolvedValue([{ ...row, role_code: 'WORKER' }]);
    await get('/api/access-test/authenticated').expect(200);
  });

  it('allows the required role and rejects a database role change with the same token', async () => {
    await get('/api/access-test/admin').expect(200);
    execute.mockResolvedValue([
      { ...row, role_code: 'WORKER', role_id: 1, role_name: '作业人员' },
    ]);
    const response = await get('/api/access-test/admin').expect(403);
    expect(response.body).toEqual({
      code: 'FORBIDDEN',
      message: '无权访问该接口',
      data: null,
    });
    const me = await get().expect(200);
    expect(me.body).toMatchObject({ data: { roleCode: 'WORKER', roleId: 1 } });
  });

  it('keeps database errors as server errors', async () => {
    execute.mockRejectedValue(new Error('database unavailable'));
    const response = await get().expect(500);
    expect(response.body).toEqual({
      code: 'INTERNAL_ERROR',
      message: '服务端异常',
      data: null,
    });
  });
});
