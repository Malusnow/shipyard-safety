import { Injectable } from '@nestjs/common';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import type { CurrentUser } from '../auth/auth.types';
import type { HazardQuery, SubmitReinspectionDto } from './dto/hazards.dto';
import type { HazardFields } from './hazards.types';

interface HazardRow extends RowDataPacket {
  id: number;
  permit_id: number;
  permit_title: string;
  location_id: number;
  location_name: string;
  reporter_id: number;
  reporter_name: string;
  reporter_employee_no: string;
  assignee_employee_no: string | null;
  assigned_by_name: string | null;
  assigned_by_employee_no: string | null;
  applicant_id: number;
  permit_status: string;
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

const HAZARD_SELECT = `SELECT h.*,p.title AS permit_title,p.applicant_id,p.status AS permit_status,
 l.name AS location_name,r.real_name AS reporter_name,r.employee_no AS reporter_employee_no,
 a.real_name AS assignee_name,a.employee_no AS assignee_employee_no,
 b.real_name AS assigned_by_name,b.employee_no AS assigned_by_employee_no
 FROM hazards h JOIN work_permits p ON p.id=h.permit_id
 JOIN work_locations l ON l.id=h.location_id JOIN users r ON r.id=h.reporter_id
 LEFT JOIN users a ON a.id=h.assignee_id LEFT JOIN users b ON b.id=h.assigned_by`;

interface CountRow extends RowDataPacket {
  total: number;
}

interface RectificationRow extends RowDataPacket {
  id: number;
  hazard_id: number;
  rectifier_id: number;
  rectifier_name: string;
  rectifier_employee_no: string;
  content: string;
  created_at: Date;
}

interface AttemptRow extends RectificationRow {
  reinspection_id: number | null;
  inspector_id: number;
  inspector_name: string;
  inspector_employee_no: string;
  result: 'PASSED' | 'FAILED';
  opinion: string;
  inspected_at: Date;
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
      HAZARD_SELECT + ' WHERE h.permit_id=? ORDER BY h.created_at ASC,h.id ASC';
    const rows = connection
      ? (await connection.execute<HazardRow[]>(sql, [id]))[0]
      : await this.database.execute<HazardRow[]>(sql, [id]);
    return rows.map((row) => this.map(row));
  }

  async find(id: number, connection?: PoolConnection) {
    const sql = HAZARD_SELECT + ' WHERE h.id=?';
    const rows = connection
      ? (await connection.execute<HazardRow[]>(sql, [id]))[0]
      : await this.database.execute<HazardRow[]>(sql, [id]);
    return rows[0] ? this.map(rows[0]) : null;
  }

  // 将访问范围放入 SQL，分页总数与详情使用相同权限条件。
  private scope(user: CurrentUser, scope?: HazardQuery['scope']) {
    if (user.roleCode === 'SAFETY_MANAGER') return { sql: '1=1', values: [] };
    if (user.roleCode === 'APPROVER')
      return {
        sql: "(p.status='PENDING' OR EXISTS (SELECT 1 FROM approval_records ar WHERE ar.permit_id=p.id AND ar.approver_id=?))",
        values: [user.id],
      };
    const history =
      'EXISTS (SELECT 1 FROM rectifications rt WHERE rt.hazard_id=h.id AND rt.rectifier_id=?)';
    if (scope === 'assigned')
      return { sql: 'h.assignee_id=?', values: [user.id] };
    if (scope === 'history') return { sql: history, values: [user.id] };
    return {
      sql: `(p.applicant_id=? OR h.assignee_id=? OR ${history})`,
      values: [user.id, user.id, user.id],
    };
  }

  // 按数据权限和筛选条件统计并分页查询隐患
  async list(user: CurrentUser, query: HazardQuery) {
    const scope = this.scope(user, query.scope);
    const conditions = [scope.sql];
    const values: (string | number)[] = [...scope.values];
    if (query.keyword !== undefined) {
      conditions.push("h.title LIKE ? ESCAPE '!'");
      values.push(`%${query.keyword.replace(/[!%_]/g, '!$&')}%`);
    }
    for (const [key, column] of [
      ['status', 'status'],
      ['severity', 'severity'],
      ['permitId', 'permit_id'],
      ['locationId', 'location_id'],
    ] as const) {
      if (query[key] !== undefined) {
        conditions.push(`h.${column}=?`);
        values.push(query[key]);
      }
    }
    const where = ' WHERE ' + conditions.join(' AND ');
    const [count] = await this.database.execute<CountRow[]>(
      'SELECT COUNT(*) AS total FROM hazards h JOIN work_permits p ON p.id=h.permit_id' +
        where,
      values,
    );
    const rows = await this.database.execute<HazardRow[]>(
      HAZARD_SELECT +
        where +
        ' ORDER BY h.created_at DESC,h.id DESC LIMIT ? OFFSET ?',
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return {
      items: rows.map((row) => this.map(row)),
      total: count.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  // 查询授权隐患及其关联作业上下文
  async accessible(user: CurrentUser, id: number) {
    const scope = this.scope(user);
    const [row] = await this.database.execute<HazardRow[]>(
      HAZARD_SELECT + ' WHERE h.id=? AND ' + scope.sql,
      [id, ...scope.values],
    );
    return row
      ? {
          hazard: this.map(row),
          applicantId: row.applicant_id,
          permitStatus: row.permit_status,
        }
      : null;
  }

  // 按可见范围查询整改记录及对应的复查结果
  async attempts(id: number, rectifierId?: number) {
    const rows = await this.database.execute<AttemptRow[]>(
      `SELECT rt.*,u.real_name AS rectifier_name,u.employee_no AS rectifier_employee_no,
      ri.id AS reinspection_id,ri.inspector_id,i.real_name AS inspector_name,i.employee_no AS inspector_employee_no,
      ri.result,ri.opinion,ri.created_at AS inspected_at
      FROM rectifications rt JOIN users u ON u.id=rt.rectifier_id
      LEFT JOIN reinspection_records ri ON ri.rectification_id=rt.id LEFT JOIN users i ON i.id=ri.inspector_id
      WHERE rt.hazard_id=?${rectifierId === undefined ? '' : ' AND rt.rectifier_id=?'} ORDER BY rt.created_at,rt.id`,
      rectifierId === undefined ? [id] : [id, rectifierId],
    );
    return rows.map((row) => ({
      rectification: {
        id: row.id,
        hazardId: row.hazard_id,
        rectifierId: row.rectifier_id,
        rectifierName: row.rectifier_name,
        rectifierEmployeeNo: row.rectifier_employee_no,
        content: row.content,
        createdAt: row.created_at.toISOString(),
      },
      reinspection:
        row.reinspection_id === null
          ? null
          : {
              id: row.reinspection_id,
              rectificationId: row.id,
              inspectorId: row.inspector_id,
              inspectorName: row.inspector_name,
              inspectorEmployeeNo: row.inspector_employee_no,
              result: row.result,
              opinion: row.opinion,
              createdAt: row.inspected_at.toISOString(),
            },
    }));
  }

  // 查询指定人员是否曾提交该隐患的整改记录
  async participated(id: number, userId: number, connection: PoolConnection) {
    const [rows] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM rectifications WHERE hazard_id=? AND rectifier_id=? LIMIT 1 FOR UPDATE',
      [id, userId],
    );
    return rows.length > 0;
  }

  // 锁定读取隐患最新整改记录及其复查情况
  async latestRectification(id: number, connection: PoolConnection) {
    const [rows] = await connection.execute<
      (RowDataPacket & { id: number; reinspection_id: number | null })[]
    >(
      `SELECT rt.id,ri.id AS reinspection_id FROM rectifications rt
       LEFT JOIN reinspection_records ri ON ri.rectification_id=rt.id
       WHERE rt.hazard_id=? ORDER BY rt.created_at DESC,rt.id DESC LIMIT 1 FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  }

  // 新增整改记录并返回包含整改人姓名和工号的结果
  async createRectification(
    id: number,
    actorId: number,
    content: string,
    connection: PoolConnection,
  ) {
    const [result] = await connection.execute<ResultSetHeader>(
      'INSERT INTO rectifications (hazard_id,rectifier_id,content,created_at) VALUES (?,?,?,UTC_TIMESTAMP())',
      [id, actorId, content],
    );
    const [rows] = await connection.execute<RectificationRow[]>(
      `SELECT rt.*,u.real_name AS rectifier_name,u.employee_no AS rectifier_employee_no
       FROM rectifications rt JOIN users u ON u.id=rt.rectifier_id WHERE rt.id=?`,
      [result.insertId],
    );
    const row = rows[0];
    return {
      id: row.id,
      hazardId: row.hazard_id,
      rectifierId: row.rectifier_id,
      rectifierName: row.rectifier_name,
      rectifierEmployeeNo: row.rectifier_employee_no,
      content: row.content,
      createdAt: row.created_at.toISOString(),
    };
  }

  // 新增对应整改的复查记录并返回包含复查人姓名和工号的结果
  async createReinspection(
    actorId: number,
    dto: SubmitReinspectionDto,
    connection: PoolConnection,
  ) {
    const [result] = await connection.execute<ResultSetHeader>(
      'INSERT INTO reinspection_records (rectification_id,inspector_id,result,opinion,created_at) VALUES (?,?,?,?,UTC_TIMESTAMP())',
      [dto.rectificationId, actorId, dto.result, dto.opinion],
    );
    const [rows] = await connection.execute<
      (RowDataPacket & {
        id: number;
        rectification_id: number;
        inspector_id: number;
        inspector_name: string;
        inspector_employee_no: string;
        result: 'PASSED' | 'FAILED';
        opinion: string;
        created_at: Date;
      })[]
    >(
      `SELECT ri.*,u.real_name AS inspector_name,u.employee_no AS inspector_employee_no
       FROM reinspection_records ri JOIN users u ON u.id=ri.inspector_id WHERE ri.id=?`,
      [result.insertId],
    );
    const row = rows[0];
    return {
      id: row.id,
      rectificationId: row.rectification_id,
      inspectorId: row.inspector_id,
      inspectorName: row.inspector_name,
      inspectorEmployeeNo: row.inspector_employee_no,
      result: row.result,
      opinion: row.opinion,
      createdAt: row.created_at.toISOString(),
    };
  }

  // 更新整改复查后的隐患状态及关闭时间
  async updateClosure(
    id: number,
    status: 'PENDING_RECTIFICATION' | 'PENDING_REINSPECTION' | 'CLOSED',
    connection: PoolConnection,
  ) {
    await connection.execute(
      "UPDATE hazards SET status=?,closed_at=IF(?='CLOSED',UTC_TIMESTAMP(),NULL),updated_at=UTC_TIMESTAMP() WHERE id=?",
      [status, status, id],
    );
  }

  // 定位隐患关联作业以保持先作业后隐患的加锁顺序
  async permitId(id: number, connection: PoolConnection) {
    const [rows] = await connection.execute<RowDataPacket[]>(
      'SELECT permit_id FROM hazards WHERE id=?',
      [id],
    );
    return rows[0] ? (rows[0].permit_id as number) : null;
  }

  // 锁定隐患并读取最新状态和当前责任人
  async lock(id: number, connection: PoolConnection) {
    const [rows] = await connection.execute<HazardRow[]>(
      'SELECT * FROM hazards WHERE id=? FOR UPDATE',
      [id],
    );
    return rows[0] ?? null;
  }

  // 锁定读取最新隐患并补齐人员姓名和工号
  async current(id: number, connection: PoolConnection) {
    const [rows] = await connection.execute<HazardRow[]>(
      `SELECT h.*,
      (SELECT title FROM work_permits WHERE id=h.permit_id) AS permit_title,
      (SELECT name FROM work_locations WHERE id=h.location_id) AS location_name,
      (SELECT real_name FROM users WHERE id=h.reporter_id) AS reporter_name,
      (SELECT employee_no FROM users WHERE id=h.reporter_id) AS reporter_employee_no,
      (SELECT real_name FROM users WHERE id=h.assignee_id) AS assignee_name,
      (SELECT employee_no FROM users WHERE id=h.assignee_id) AS assignee_employee_no,
      (SELECT real_name FROM users WHERE id=h.assigned_by) AS assigned_by_name,
      (SELECT employee_no FROM users WHERE id=h.assigned_by) AS assigned_by_employee_no
      FROM hazards h WHERE h.id=? FOR UPDATE`,
      [id],
    );
    return this.map(rows[0]);
  }

  // 更新当前责任人及最近分配信息并将隐患置为待整改
  async assign(
    id: number,
    assigneeId: number,
    actorId: number,
    connection: PoolConnection,
  ) {
    await connection.execute(
      "UPDATE hazards SET assignee_id=?,assigned_by=?,assigned_at=UTC_TIMESTAMP(),updated_at=UTC_TIMESTAMP(),status='PENDING_RECTIFICATION' WHERE id=?",
      [assigneeId, actorId, id],
    );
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
      reporterEmployeeNo: row.reporter_employee_no,
      assigneeId: row.assignee_id,
      assigneeName: row.assignee_name,
      assigneeEmployeeNo: row.assignee_employee_no,
      assignedBy: row.assigned_by,
      assignedByName: row.assigned_by_name,
      assignedByEmployeeNo: row.assigned_by_employee_no,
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
