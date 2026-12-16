import { BadRequestException, Injectable } from '@nestjs/common';
import { StatisticsQuery } from './dto/statistics.dto';
import { StatisticsRepository } from './statistics.repository';
import type { StatisticsOverview, StatisticsRange } from './statistics.types';

const DAY = 86400000;

const SHANGHAI_OFFSET = 8 * 3600000;

@Injectable()
export class StatisticsService {
  constructor(private readonly repository: StatisticsRepository) {}

  // 校验统计日期范围、查询聚合结果并补齐趋势时间桶。
  async overview(query: StatisticsQuery): Promise<StatisticsOverview> {
    const today = new Date(Date.now() + SHANGHAI_OFFSET)
      .toISOString()
      .slice(0, 10);
    const { startDate, endDate, granularity } = query;
    if ((startDate === undefined) !== (endDate === undefined))
      throw new BadRequestException('开始日期和结束日期必须同时提供');
    const range: StatisticsRange = {
      startDate:
        startDate ??
        new Date(Date.parse(today) - 29 * DAY).toISOString().slice(0, 10),
      endDate: endDate ?? today,
      timezone: 'Asia/Shanghai',
      granularity,
    };
    const start = Date.parse(range.startDate);
    const end = Date.parse(range.endDate);
    if (start > end || (end - start) / DAY + 1 > 366 || range.endDate > today)
      throw new BadRequestException(
        '日期范围须为1至366个自然日，且不得晚于今天',
      );

    const result = await this.repository.overview(
      new Date(start - SHANGHAI_OFFSET),
      new Date(end + DAY - SHANGHAI_OFFSET),
      granularity,
    );

    // 按统计粒度补齐无新增业务的日期或月份。
    const buckets = new Map(result.trend.map((item) => [item.period, item]));
    const trend: StatisticsOverview['trend'] = [];
    const cursor = new Date(start);
    if (granularity === 'month') cursor.setUTCDate(1);
    while (cursor.getTime() <= end) {
      const period = cursor
        .toISOString()
        .slice(0, granularity === 'day' ? 10 : 7);
      trend.push(
        buckets.get(period) ?? { period, permitCount: 0, hazardCount: 0 },
      );
      if (granularity === 'day') cursor.setUTCDate(cursor.getUTCDate() + 1);
      else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    return { range, ...result, trend };
  }
}
