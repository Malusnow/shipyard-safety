import { Injectable } from '@nestjs/common';
import type { QueryResult, RowDataPacket, ResultSetHeader } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import type { CurrentUser } from '../auth/auth.types';
import type {
  ApprovalQuery,
  ApprovePermitDto,
  CreatePermitDto,
  EditPermitDto,
  PermitQuery,
} from './dto/permits.dto';
import type { Approval, Permit } from './permits.types';

interface PermitRow extends RowDataPacket {
  id: number;
  applicant_id: number;
  applicant_name: string;
  work_type_id: number;
  work_type_name: string;
  location_id: number;
  location_name: string;
  title: string;
  description: string;
  safety_measures: string;
  planned_start_at: Date;
  planned_end_at: Date;
  actual_start_at: Date | null;
  actual_end_at: Date | null;
  status: Permit['status'];
  created_at: Date;
  submitted_at: Date;
  updated_at: Date;
  last_control_by: number | null;
  last_control_by_name: string | null;
  last_control_by_employee_no: string | null;
  last_control_at: Date | null;
  last_control_reason: string | null;
}

interface ApprovalRow extends RowDataPacket {
  id: number;
  permit_id: number;
  approver_id: number;
  approver_name: string;
  result: Approval['result'];
  opinion: string;
  created_at: Date;
  permit_title: string;
}

interface CountRow extends RowDataPacket {
  total: number;
}

const SELECT =
  'SELECT p.*, u.real_name AS applicant_name, t.name AS work_type_name, l.name AS location_name, c.real_name AS last_control_by_name, c.employee_no AS last_control_by_employee_no FROM work_permits p LEFT JOIN users c ON c.id=p.last_control_by JOIN users u ON u.id=p.applicant_id JOIN work_types t ON t.id=p.work_type_id JOIN work_locations l ON l.id=p.location_id';

@Injectable()
export class PermitsRepository {
  constructor(private readonly database: DatabaseService) {}

  // 使用事务连接或连接池执行查询
  private async execute<T extends QueryResult>(
    sql: string,
    values: (string | number | Date)[],
    connection?: PoolConnection,
  ): Promise<T> {
    if (connection) {
      const [rows] = await connection.execute<T>(sql, values);
      return rows;
    }
    return this.database.execute<T>(sql, values);
  }

  // 锁定并读取最新申请信息
  async lock(id: number, connection: PoolConnection) {
    // 直接使用锁定读的申请字段，避免此前身份查询建立的快照返回旧状态。
    // 名称使用子查询读取，外层只锁申请，不额外锁申请人或基础数据行。
    const [row] = await this.execute<PermitRow[]>(
      `SELECT p.*,
       (SELECT real_name FROM users WHERE id=p.applicant_id) AS applicant_name,
       (SELECT name FROM work_types WHERE id=p.work_type_id) AS work_type_name,
       (SELECT name FROM work_locations WHERE id=p.location_id) AS location_name,
       (SELECT real_name FROM users WHERE id=p.last_control_by) AS last_control_by_name,
       (SELECT employee_no FROM users WHERE id=p.last_control_by) AS last_control_by_employee_no
       FROM work_permits p WHERE p.id=? FOR UPDATE`,
      [id],
      connection,
    );
    return row ? this.map(row) : null;
  }

  // 读取申请详情
  async find(id: number, connection?: PoolConnection) {
    const [row] = await this.execute<PermitRow[]>(
      `${SELECT} WHERE p.id=?`,
      [id],
      connection,
    );
    return row ? this.map(row) : null;
  }

  // 构建数据访问范围并查询申请列表
  private scope(user: CurrentUser) {
    if (user.roleCode === 'WORKER')
      return { sql: 'p.applicant_id=?', values: [user.id] };
    if (user.roleCode === 'APPROVER')
      return {
        sql: "(p.status='PENDING' OR EXISTS (SELECT 1 FROM approval_records a WHERE a.permit_id=p.id AND a.approver_id=?))",
        values: [user.id],
      };
    return { sql: '1=1', values: [] };
  }

  async list(user: CurrentUser, query: PermitQuery) {
    const scope = this.scope(user);
    const conditions = [scope.sql];
    const values: (string | number)[] = [...scope.values];
    if (query.keyword !== undefined) {
      conditions.push(
        "(p.title LIKE ? ESCAPE '!' OR u.real_name LIKE ? ESCAPE '!')",
      );
      const word = `%${query.keyword.replace(/[!%_]/g, '!$&')}%`;
      values.push(word, word);
    }
    if (query.status !== undefined) {
      conditions.push('p.status=?');
      values.push(query.status);
    }
    if (query.workTypeId !== undefined) {
      conditions.push('p.work_type_id=?');
      values.push(query.workTypeId);
    }
    if (query.locationId !== undefined) {
      conditions.push('p.location_id=?');
      values.push(query.locationId);
    }
    const where = ` WHERE ${conditions.join(' AND ')}`;
    const [count] = await this.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM work_permits p JOIN users u ON u.id=p.applicant_id${where}`,
      values,
    );
    const rows = await this.execute<PermitRow[]>(
      `${SELECT}${where} ORDER BY p.submitted_at DESC,p.id DESC LIMIT ? OFFSET ?`,
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return {
      items: rows.map((row) => this.map(row)),
      total: count.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  // 查询审批参与情况及审批历史
  async hasApproval(id: number, userId: number, connection?: PoolConnection) {
    const rows = await this.execute<RowDataPacket[]>(
      'SELECT id FROM approval_records WHERE permit_id=? AND approver_id=? LIMIT 1',
      [id, userId],
      connection,
    );
    return rows.length > 0;
  }

  async approvals(
    id: number,
    approverId?: number,
    connection?: PoolConnection,
  ) {
    const rows = await this.execute<ApprovalRow[]>(
      `SELECT a.*, u.real_name AS approver_name FROM approval_records a JOIN users u ON u.id=a.approver_id WHERE a.permit_id=?${approverId === undefined ? '' : ' AND a.approver_id=?'} ORDER BY a.created_at ASC,a.id ASC`,
      approverId === undefined ? [id] : [id, approverId],
      connection,
    );
    return rows.map((row) => this.mapApproval(row));
  }

  async mine(id: number, query: ApprovalQuery) {
    const where = ` WHERE a.approver_id=?${query.result === undefined ? '' : ' AND a.result=?'}`;
    const values: (string | number)[] =
      query.result === undefined ? [id] : [id, query.result];
    const [count] = await this.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM approval_records a${where}`,
      values,
    );
    const rows = await this.execute<ApprovalRow[]>(
      `SELECT a.*, u.real_name AS approver_name,p.title AS permit_title FROM approval_records a JOIN users u ON u.id=a.approver_id JOIN work_permits p ON p.id=a.permit_id${where} ORDER BY a.created_at DESC,a.id DESC LIMIT ? OFFSET ?`,
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return {
      items: rows.map((row) => ({
        ...this.mapApproval(row),
        permitTitle: row.permit_title,
      })),
      total: count.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  // 写入申请内容与提交状态
  async create(
    userId: number,
    dto: CreatePermitDto,
    connection: PoolConnection,
  ) {
    const result = await this.execute<ResultSetHeader>(
      `INSERT INTO work_permits (applicant_id,work_type_id,location_id,title,description,safety_measures,planned_start_at,planned_end_at,status,created_at,submitted_at,updated_at) VALUES (?,?,?,?,?,?,?,?,'PENDING',UTC_TIMESTAMP(),UTC_TIMESTAMP(),UTC_TIMESTAMP())`,
      [
        userId,
        dto.workTypeId,
        dto.locationId,
        dto.title,
        dto.description,
        dto.safetyMeasures,
        new Date(Math.floor(Date.parse(dto.plannedStartAt) / 1000) * 1000),
        new Date(Math.floor(Date.parse(dto.plannedEndAt) / 1000) * 1000),
      ],
      connection,
    );
    return result.insertId;
  }

  async edit(id: number, dto: EditPermitDto, connection: PoolConnection) {
    const fields: string[] = [];
    const values: (string | Date | number)[] = [];
    for (const [key, column] of [
      ['title', 'title'],
      ['description', 'description'],
      ['safetyMeasures', 'safety_measures'],
      ['plannedStartAt', 'planned_start_at'],
      ['plannedEndAt', 'planned_end_at'],
    ] as const) {
      const value = dto[key];
      if (value !== undefined) {
        fields.push(`${column}=?`);
        values.push(
          key === 'plannedStartAt' || key === 'plannedEndAt'
            ? new Date(Math.floor(Date.parse(value) / 1000) * 1000)
            : value,
        );
      }
    }
    await this.execute<ResultSetHeader>(
      `UPDATE work_permits SET ${fields.join(',')},updated_at=UTC_TIMESTAMP() WHERE id=?`,
      [...values, id],
      connection,
    );
  }

  async status(
    id: number,
    status: Permit['status'],
    connection: PoolConnection,
  ) {
    await this.execute<ResultSetHeader>(
      `UPDATE work_permits SET status=?,updated_at=UTC_TIMESTAMP()${status === 'PENDING' ? ',submitted_at=UTC_TIMESTAMP()' : ''} WHERE id=?`,
      [status, id],
      connection,
    );
  }

  // 追加现场检查审批记录
  async approve(
    id: number,
    userId: number,
    dto: ApprovePermitDto,
    connection: PoolConnection,
  ) {
    await this.execute<ResultSetHeader>(
      'INSERT INTO approval_records (permit_id,approver_id,result,opinion,created_at) VALUES (?,?,?,?,UTC_TIMESTAMP())',
      [id, userId, dto.result, dto.opinion],
      connection,
    );
  }

  // 记录作业实际开始与完成时间
  async start(id: number, now: Date, connection: PoolConnection) {
    await this.execute<ResultSetHeader>(
      "UPDATE work_permits SET status='IN_PROGRESS',actual_start_at=?,updated_at=? WHERE id=?",
      [now, now, id],
      connection,
    );
  }

  async complete(id: number, now: Date, connection: PoolConnection) {
    await this.execute<ResultSetHeader>(
      "UPDATE work_permits SET status='COMPLETED',actual_end_at=?,updated_at=? WHERE id=?",
      [now, now, id],
      connection,
    );
  }

  // 更新监管状态及最近管控信息
  async control(
    id: number,
    status: 'SUSPENDED' | 'IN_PROGRESS' | 'TERMINATED',
    actorId: number,
    reason: string,
    now: Date,
    connection: PoolConnection,
  ) {
    await this.execute<ResultSetHeader>(
      `UPDATE work_permits SET status=?,last_control_by=?,last_control_at=?,last_control_reason=?,updated_at=?${status === 'TERMINATED' ? ',actual_end_at=?' : ''} WHERE id=?`,
      [
        status,
        actorId,
        now,
        reason,
        now,
        ...(status === 'TERMINATED' ? [now] : []),
        id,
      ],
      connection,
    );
  }

  // 转换审批与申请的响应字段
  private mapApproval(row: ApprovalRow): Approval {
    return {
      id: row.id,
      permitId: row.permit_id,
      approverId: row.approver_id,
      approverName: row.approver_name,
      result: row.result,
      opinion: row.opinion,
      createdAt: row.created_at.toISOString(),
    };
  }

  private map(row: PermitRow): Permit {
    return {
      id: row.id,
      applicantId: row.applicant_id,
      applicantName: row.applicant_name,
      workTypeId: row.work_type_id,
      workTypeName: row.work_type_name,
      locationId: row.location_id,
      locationName: row.location_name,
      title: row.title,
      description: row.description,
      safetyMeasures: row.safety_measures,
      plannedStartAt: row.planned_start_at.toISOString(),
      plannedEndAt: row.planned_end_at.toISOString(),
      actualStartAt: row.actual_start_at?.toISOString() ?? null,
      actualEndAt: row.actual_end_at?.toISOString() ?? null,
      status: row.status,
      createdAt: row.created_at.toISOString(),
      submittedAt: row.submitted_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
      lastControlBy: row.last_control_by,
      lastControlByName: row.last_control_by_name,
      lastControlByEmployeeNo: row.last_control_by_employee_no,
      lastControlAt: row.last_control_at?.toISOString() ?? null,
      lastControlReason: row.last_control_reason,
      expired: Date.now() >= row.planned_end_at.getTime(),
    };
  }
}
