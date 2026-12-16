import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service';
import { DashboardModule } from '../src/modules/dashboard/dashboard.module';

describe('Dashboard API', () => {
  let app: INestApplication<App>;
  let token: string;
  const execute = jest.fn<Promise<unknown[]>, [string, unknown[]]>();
  const user = {
    id: 71,
    employee_no: 'test',
    real_name: '测试',
    role_id: 1,
    role_code: 'WORKER',
    role_name: '测试',
    status: 1,
    created_at: new Date(),
    updated_at: new Date(),
  };
  const get = (query = '') =>
    request(app.getHttpServer())
      .get('/api/dashboard/overview' + query)
      .set('Authorization', 'Bearer ' + token);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'dashboard-test' })],
        }),
        DashboardModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue({ execute })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    token = await module.get(JwtService).signAsync({ sub: user.id });
  });

  beforeEach(() => {
    execute.mockReset();
    execute.mockResolvedValue([user]);
  });

  afterAll(async () => {
    await app.close();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .get('/api/dashboard/overview')
      .expect(401);
  });

  it('rejects disabled users', async () => {
    execute.mockResolvedValue([{ ...user, status: 0 }]);
    await get().expect(401);
  });

  it.each(['?userId=2', '?roleCode=ADMIN', '?unknown=1'])(
    'rejects query %s',
    async (query) => {
      await get(query).expect(400);
      expect(execute).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    [
      'WORKER',
      {
        myTotalPermits: 9,
        myPendingPermits: 1,
        myInProgressPermits: 1,
        myApprovedPermits: 1,
        myPendingHandlingPermits: 2,
      },
      { myRectificationTasks: 3 },
    ],
    [
      'APPROVER',
      { pendingPermits: 2 },
      { myApprovals: 3, myApprovedApprovals: 1, myReturnedApprovals: 2 },
    ],
    [
      'SAFETY_MANAGER',
      { inProgressPermits: 1, suspendedPermits: 2 },
      { openHazards: 3, pendingReinspections: 1, unassignedHazards: 1 },
    ],
    ['ADMIN', { totalUsers: 5, enabledUsers: 4, disabledUsers: 1 }, null],
  ])(
    'returns only %s counts using authenticated identity',
    async (role, first, second) => {
      execute
        .mockResolvedValueOnce([{ ...user, role_code: role }])
        .mockResolvedValueOnce([first]);
      if (second) execute.mockResolvedValueOnce([second]);
      const response = await get().expect(200);
      expect(response.body).toEqual({
        code: 'OK',
        message: '成功',
        data: { roleCode: role, counts: { ...first, ...second } },
      });
      expect(execute).toHaveBeenCalledTimes(second ? 3 : 2);
      if (role === 'WORKER') {
        expect(execute.mock.calls[1][1]).toEqual([71]);
        expect(execute.mock.calls[2][1]).toEqual([71]);
      }
      if (role === 'APPROVER') expect(execute.mock.calls[2][1]).toEqual([71]);
    },
  );
});
