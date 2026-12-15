import { Injectable } from '@nestjs/common';
import type { RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import type { ApprovalHazardDto } from '../permits/dto/permits.dto';
interface HazardRow extends RowDataPacket {
  id: number;
  permit_id: number | null;
  permit_title: string | null;
  location_id: number;
  location_name: string;
  reporter_id: number;
  reporter_name: string;
  assignee_id: number | null;
  assignee_name: string | null;
  assigned_by: number | null;
  title: string;
  description: string;
  source: 'APPROVAL' | 'WORK_PATROL' | 'ROUTINE_PATROL';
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
  async hasOpen(permitId: number, connection: PoolConnection) {
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM hazards WHERE permit_id=? AND status<>'CLOSED' ORDER BY id FOR UPDATE",
      [permitId],
    );
    return rows.length > 0;
  }
  async createApproval(
    permitId: number,
    locationId: number,
    reporterId: number,
    dto: ApprovalHazardDto,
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
  async forPermit(id: number, connection?: PoolConnection) {
    const sql =
      'SELECT * FROM v_hazard_details WHERE permit_id=? ORDER BY created_at ASC,id ASC';
    const rows = connection
      ? (await connection.execute<HazardRow[]>(sql, [id]))[0]
      : await this.database.execute<HazardRow[]>(sql, [id]);
    return rows.map((row) => ({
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
    }));
  }
}
