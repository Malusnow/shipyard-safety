import { Injectable } from '@nestjs/common';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import type { HazardFields } from './hazards.types';
interface HazardRow extends RowDataPacket {
  id: number;
  permit_id: number;
  permit_title: string;
  location_id: number;
  location_name: string;
  reporter_id: number;
  reporter_name: string;
  assignee_id: number | null;
  assignee_name: string | null;
  assigned_by: number | null;
  title: string;
  description: string;
  source: 'APPROVAL' | 'WORK_PATROL';
  severity: 'GENERAL' | 'MAJOR';
  status:
    'UNASSIGNED' | 'PENDING_RECTIFICATION' | 'PENDING_REINSPECTION' | 'CLOSED';
  created_at: Date;
  assigned_at: Date | null;
  closed_at: Date | null;
  updated_at: Date;
}
@Injectable()
export class HazardsRepository {
  constructor(private readonly database: DatabaseService) {}

  // 锁定并检查未关闭的关联隐患
  async hasOpen(permitId: number, connection: PoolConnection) {
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM hazards WHERE permit_id=? AND status<>'CLOSED' ORDER BY id FOR UPDATE",
      [permitId],
    );
    return rows.length > 0;
  }

  // 写入审批检查发现的隐患
  async createApproval(
    permitId: number,
    locationId: number,
    reporterId: number,
    dto: HazardFields,
    connection: PoolConnection,
  ) {
    await connection.execute(
      "INSERT INTO hazards (permit_id,location_id,reporter_id,title,description,source,severity,status,created_at,updated_at) VALUES (?,?,?,?,?,'APPROVAL',?,'UNASSIGNED',UTC_TIMESTAMP(),UTC_TIMESTAMP())",
      [
        permitId,
        locationId,
        reporterId,
        dto.title,
        dto.description,
        dto.severity,
      ],
    );
  }

  // 写入作业巡查发现的隐患
  async createPatrol(
    permitId: number,
    locationId: number,
    reporterId: number,
    dto: HazardFields,
    connection: PoolConnection,
  ) {
    const [result] = await connection.execute<ResultSetHeader>(
      "INSERT INTO hazards (permit_id,location_id,reporter_id,title,description,source,severity,status,created_at,updated_at) VALUES (?,?,?,?,?,'WORK_PATROL',?,'UNASSIGNED',UTC_TIMESTAMP(),UTC_TIMESTAMP())",
      [
        permitId,
        locationId,
        reporterId,
        dto.title,
        dto.description,
        dto.severity,
      ],
    );
    return result.insertId;
  }

  // 查询作业关联隐患及单条隐患详情
  async forPermit(id: number, connection?: PoolConnection) {
    const sql =
      'SELECT * FROM v_hazard_details WHERE permit_id=? ORDER BY created_at ASC,id ASC';
    const rows = connection
      ? (await connection.execute<HazardRow[]>(sql, [id]))[0]
      : await this.database.execute<HazardRow[]>(sql, [id]);
    return rows.map((row) => this.map(row));
  }

  async find(id: number, connection: PoolConnection) {
    const [rows] = await connection.execute<HazardRow[]>(
      'SELECT * FROM v_hazard_details WHERE id=?',
      [id],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  // 转换隐患字段与时间格式
  private map(row: HazardRow) {
    return {
      id: row.id,
      permitId: row.permit_id,
      permitTitle: row.permit_title,
      locationId: row.location_id,
      locationName: row.location_name,
      reporterId: row.reporter_id,
      reporterName: row.reporter_name,
      assigneeId: row.assignee_id,
      assigneeName: row.assignee_name,
      assignedBy: row.assigned_by,
      title: row.title,
      description: row.description,
      source: row.source,
      severity: row.severity,
      status: row.status,
      createdAt: row.created_at.toISOString(),
      assignedAt: row.assigned_at?.toISOString() ?? null,
      closedAt: row.closed_at?.toISOString() ?? null,
      updatedAt: row.updated_at.toISOString(),
    };
  }
}
