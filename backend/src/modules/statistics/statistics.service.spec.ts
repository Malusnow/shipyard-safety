import { StatisticsService } from './statistics.service';
import { StatisticsRepository } from './statistics.repository';
import { StatisticsQuery } from './dto/statistics.dto';

describe('StatisticsService dates and buckets', () => {
  const result = {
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
    severities: [],
  };
  const overview = jest.fn().mockResolvedValue(result);
  const service = new StatisticsService({
    overview,
  } as unknown as StatisticsRepository);

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-15T17:00:00Z'));
    overview.mockClear();
  });

  afterEach(() => jest.useRealTimers());

  it('defaults to 30 Shanghai calendar days and converts inclusive dates to UTC', async () => {
    const data = await service.overview(new StatisticsQuery());
    expect(data.range).toEqual({
      startDate: '2026-11-17',
      endDate: '2026-12-16',
      timezone: 'Asia/Shanghai',
      granularity: 'day',
    });
    expect(overview).toHaveBeenCalledWith(
      new Date('2026-11-16T16:00:00Z'),
      new Date('2026-12-16T16:00:00Z'),
      'day',
    );
    expect(data.trend).toHaveLength(30);
    expect(data.summary.closureRate).toBeNull();
  });

  it('fills leap day and preserves real aggregate values', async () => {
    overview.mockResolvedValueOnce({
      ...result,
      trend: [{ period: '2024-02-29', permitCount: 2, hazardCount: 0 }],
    });
    const data = await service.overview({
      startDate: '2024-02-28',
      endDate: '2024-03-01',
      granularity: 'day',
    });
    expect(data.trend).toEqual([
      { period: '2024-02-28', permitCount: 0, hazardCount: 0 },
      { period: '2024-02-29', permitCount: 2, hazardCount: 0 },
      { period: '2024-03-01', permitCount: 0, hazardCount: 0 },
    ]);
  });

  it('fills months across years without widening the query range', async () => {
    const data = await service.overview({
      startDate: '2025-12-15',
      endDate: '2026-02-02',
      granularity: 'month',
    });
    expect(data.trend.map((row) => row.period)).toEqual([
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(overview).toHaveBeenCalledWith(
      new Date('2025-12-14T16:00:00Z'),
      new Date('2026-02-02T16:00:00Z'),
      'month',
    );
  });

  it('accepts exactly 366 inclusive days', async () => {
    expect(
      (
        await service.overview({
          startDate: '2024-01-01',
          endDate: '2024-12-31',
          granularity: 'day',
        })
      ).trend,
    ).toHaveLength(366);
  });

  it.each([
    { startDate: '2024-01-01', endDate: '2025-01-01' },
    { startDate: '2026-12-16', endDate: '2026-12-15' },
    { startDate: '2026-12-16', endDate: '2026-12-17' },
    { startDate: '2026-12-16' },
    { endDate: '2026-12-16' },
  ])('rejects invalid range %j before SQL', async (dates) => {
    await expect(
      service.overview({ ...dates, granularity: 'day' }),
    ).rejects.toThrow();
    expect(overview).not.toHaveBeenCalled();
  });
});
