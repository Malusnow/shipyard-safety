import type { StatisticsOverview } from '../src/modules/statistics/statistics.types';
import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service';
import { StatisticsModule } from '../src/modules/statistics/statistics.module';
import { StatisticsRepository } from '../src/modules/statistics/statistics.repository';

describe('Statistics API', () => {
  let app: INestApplication<App>;
  let token: string;
  const execute = jest.fn();
  const overview = jest.fn();
  const user = {
    id: 71,
    employee_no: 'stats',
    real_name: '测试',
    role_id: 1,
    role_code: 'SAFETY_MANAGER',
    role_name: '安全管理员',
    status: 1,
    created_at: new Date(),
    updated_at: new Date(),
  };
  const get = (query = '') =>
    request(app.getHttpServer())
      .get('/api/statistics/overview' + query)
      .set('Authorization', 'Bearer ' + token);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'statistics-test' })],
        }),
        StatisticsModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue({ execute })
      .overrideProvider(StatisticsRepository)
      .useValue({ overview })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    token = await module.get(JwtService).signAsync({ sub: user.id });
  });

  beforeEach(() => {
    execute.mockReset().mockResolvedValue([user]);
    overview.mockReset().mockResolvedValue({
      summary: {
        newPermitCount: 0,
        newHazardCount: 0,
        closedHazardCount: 0,
        closureRate: null,
        averageClosureDurationSeconds: null,
      },
      trend: [],
      workTypes: [],
      locations: [],
      severities: [
        { severity: 'GENERAL', hazardCount: 0 },
        { severity: 'MAJOR', hazardCount: 0 },
      ],
    });
  });

  afterAll(async () => app.close());

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .get('/api/statistics/overview')
      .expect(401);
  });

  it('rejects disabled accounts', async () => {
    execute.mockResolvedValue([{ ...user, status: 0 }]);
    await get().expect(401);
  });

  it.each(['WORKER', 'APPROVER', 'ADMIN'])('rejects %s', async (role_code) => {
    execute.mockResolvedValue([{ ...user, role_code }]);
    await get().expect(403);
    expect(overview).not.toHaveBeenCalled();
  });

  it.each([
    '?startDate=2024-02-30&endDate=2024-03-01',
    '?startDate=2023-02-29&endDate=2023-03-01',
    '?startDate=2024-1-01&endDate=2024-01-02',
    '?startDate=2024-01-01T00:00:00Z&endDate=2024-01-02',
    '?startDate=&endDate=',
    '?startDate=2024-01-01',
    '?endDate=2024-01-01',
    '?startDate=2024-01-02&endDate=2024-01-01',
    '?startDate=2024-01-01&endDate=2025-01-01',
    '?startDate=9999-01-01&endDate=9999-01-01',
    '?granularity=week',
    '?userId=1',
    '?roleCode=ADMIN',
    '?timezone=UTC',
    '?startDate=2024-01-01&startDate=2024-01-02&endDate=2024-01-03',
  ])('rejects invalid query %s', async (query) => {
    const response = await get(query).expect(400);
    expect((response.body as { code: string }).code).toBe('VALIDATION_ERROR');
    expect(overview).not.toHaveBeenCalled();
  });

  it('returns structured statistics and zero buckets with nullable ratios', async () => {
    const response = await get(
      '?startDate=2024-02-28&endDate=2024-03-01&granularity=day',
    ).expect(200);
    expect((response.body as { code: string }).code).toBe('OK');
    expect((response.body as { data: StatisticsOverview }).data.range).toEqual({
      startDate: '2024-02-28',
      endDate: '2024-03-01',
      granularity: 'day',
      timezone: 'Asia/Shanghai',
    });
    expect(
      (response.body as { data: StatisticsOverview }).data.trend,
    ).toHaveLength(3);
    expect(
      (response.body as { data: StatisticsOverview }).data.summary.closureRate,
    ).toBeNull();
    expect(
      (response.body as { data: StatisticsOverview }).data.summary
        .newHazardCount,
    ).toBe(0);
    expect(overview).toHaveBeenCalledWith(
      new Date('2024-02-27T16:00:00Z'),
      new Date('2024-03-01T16:00:00Z'),
      'day',
    );
  });

  it('propagates query errors instead of returning zeros', async () => {
    overview.mockRejectedValue(new Error('SQL failure'));
    const response = await get(
      '?startDate=2024-01-01&endDate=2024-01-01',
    ).expect(500);
    expect(response.body).toEqual({
      code: 'INTERNAL_ERROR',
      message: '服务端异常',
      data: null,
    });
  });
});
