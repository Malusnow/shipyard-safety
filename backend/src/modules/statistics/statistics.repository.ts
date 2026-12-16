import { Injectable } from '@nestjs/common';
import type { RowDataPacket } from 'mysql2';
import { DatabaseService } from '../../database/database.service';
import type { StatisticsOverview } from './statistics.types';

@Injectable()
export class StatisticsRepository {
  constructor(private readonly database: DatabaseService) {}

  // 在同一只读快照内查询统计概览。
  overview(start: Date, end: Date, granularity: 'day' | 'month') {
    return this.database.readSnapshot(
      async (connection): Promise<Omit<StatisticsOverview, 'range'>> => {
        const values = [start, end];
        // 统计新增申请、隐患数量及当前闭环效率。
        const [permits] = await connection.execute<RowDataPacket[]>(
          'SELECT COUNT(*) AS count FROM work_permits WHERE created_at>=? AND created_at<?',
          values,
        );
        const [hazards] = await connection.execute<RowDataPacket[]>(
          `SELECT COUNT(*) AS count,
         COUNT(CASE WHEN status='CLOSED' THEN 1 END) AS closed,
         ROUND(100.0 * COUNT(CASE WHEN status='CLOSED' THEN 1 END) / NULLIF(COUNT(*),0),2) AS rate,
         ROUND(AVG(CASE WHEN status='CLOSED' THEN TIMESTAMPDIFF(SECOND,created_at,closed_at) END),2) AS duration
         FROM hazards WHERE created_at>=? AND created_at<?`,
          values,
        );
        const summary = {
          newPermitCount: Number(permits[0].count),
          newHazardCount: Number(hazards[0].count),
          closedHazardCount: Number(hazards[0].closed),
          closureRate:
            hazards[0].rate === null ? null : Number(hazards[0].rate),
          averageClosureDurationSeconds:
            hazards[0].duration === null ? null : Number(hazards[0].duration),
        };

        // 统计上海自然日或月份的新增趋势。
        const format = granularity === 'day' ? '%Y-%m-%d' : '%Y-%m';
        const [trend] = await connection.execute<RowDataPacket[]>(
          `SELECT period,SUM(permitCount) AS permitCount,SUM(hazardCount) AS hazardCount FROM (
          SELECT DATE_FORMAT(DATE_ADD(created_at,INTERVAL 8 HOUR),?) AS period,COUNT(*) AS permitCount,0 AS hazardCount
          FROM work_permits WHERE created_at>=? AND created_at<? GROUP BY period
          UNION ALL
          SELECT DATE_FORMAT(DATE_ADD(created_at,INTERVAL 8 HOUR),?) AS period,0 AS permitCount,COUNT(*) AS hazardCount
          FROM hazards WHERE created_at>=? AND created_at<? GROUP BY period
        ) counts GROUP BY period ORDER BY period`,
          [format, ...values, format, ...values],
        );
        const trendItems = trend.map((row) => ({
          period: row.period as string,
          permitCount: Number(row.permitCount),
          hazardCount: Number(row.hazardCount),
        }));

        // 分别聚合各类别的申请数和隐患数，避免关联后重复计数。
        const [types] = await connection.execute<RowDataPacket[]>(
          `SELECT t.id,t.name,SUM(c.permitCount) AS permitCount,SUM(c.hazardCount) AS hazardCount FROM (
          SELECT work_type_id,COUNT(*) AS permitCount,0 AS hazardCount FROM work_permits
          WHERE created_at>=? AND created_at<? GROUP BY work_type_id
          UNION ALL
          SELECT p.work_type_id,0 AS permitCount,COUNT(*) AS hazardCount FROM hazards h
          JOIN work_permits p ON p.id=h.permit_id
          WHERE h.created_at>=? AND h.created_at<? GROUP BY p.work_type_id
        ) c JOIN work_types t ON t.id=c.work_type_id GROUP BY t.id,t.name ORDER BY t.id`,
          [...values, ...values],
        );
        const workTypes = types.map((row) => ({
          workTypeId: Number(row.id),
          workTypeName: row.name as string,
          permitCount: Number(row.permitCount),
          hazardCount: Number(row.hazardCount),
        }));

        // 统计各作业地点的隐患数量。
        const [locations] = await connection.execute<RowDataPacket[]>(
          `SELECT l.id,l.name,COUNT(*) AS count FROM hazards h JOIN work_locations l ON l.id=h.location_id
         WHERE h.created_at>=? AND h.created_at<? GROUP BY l.id,l.name ORDER BY l.id`,
          values,
        );
        const locationItems = locations.map((row) => ({
          locationId: Number(row.id),
          locationName: row.name as string,
          hazardCount: Number(row.count),
        }));

        // 统计一般隐患和重大隐患数量。
        const [severities] = await connection.execute<RowDataPacket[]>(
          'SELECT severity,COUNT(*) AS count FROM hazards WHERE created_at>=? AND created_at<? GROUP BY severity',
          values,
        );
        const severityItems = (['GENERAL', 'MAJOR'] as const).map(
          (severity) => ({
            severity,
            hazardCount: Number(
              severities.find((row) => row.severity === severity)?.count ?? 0,
            ),
          }),
        );

        return {
          summary,
          trend: trendItems,
          workTypes,
          locations: locationItems,
          severities: severityItems,
        };
      },
    );
  }
}
