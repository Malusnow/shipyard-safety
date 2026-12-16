import { Injectable } from '@nestjs/common';
import type { QueryResult, ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import type { CurrentUser, RoleCode } from '../auth/auth.types';
import type {
  CreateUserDto,
  ListUsersQuery,
  UpdateUserDto,
} from './dto/users.dto';

interface UserRow extends RowDataPacket {
  id: number;
  employee_no: string;
  real_name: string;
  role_id: number;
  role_code: RoleCode;
  role_name: string;
  status: number;
  created_at: Date;
  updated_at: Date;
}

export interface Role extends RowDataPacket {
  id: number;
  code: RoleCode;
  name: string;
  description: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

const USER_SELECT = `SELECT u.id, u.employee_no, u.real_name, u.role_id,
  r.code AS role_code, r.name AS role_name, u.status, u.created_at, u.updated_at
  FROM users u JOIN roles r ON r.id = u.role_id`;

@Injectable()
export class UsersRepository {
  constructor(private readonly database: DatabaseService) {}

  // 使用事务连接或连接池执行查询
  private async execute<T extends QueryResult>(
    sql: string,
    values: (string | number)[],
    connection?: PoolConnection,
  ): Promise<T> {
    if (connection) {
      const [rows] = await connection.execute<T>(sql, values);
      return rows;
    }
    return this.database.execute<T>(sql, values);
  }

  // 查询固定角色
  roles() {
    return this.execute<Role[]>(
      'SELECT id, code, name, description FROM roles ORDER BY id',
      [],
    );
  }

  async role(id: number, connection: PoolConnection) {
    const [role] = await this.execute<Role[]>(
      'SELECT id, code, name, description FROM roles WHERE id = ?',
      [id],
      connection,
    );
    return role;
  }

  // 锁定管理员角色及相关用户
  async lockAdminRole(connection: PoolConnection) {
    // 所有用户管理写入先锁同一固定角色行，再按 ID 锁用户，避免管理员互改时交叉加锁。
    await this.execute<RowDataPacket[]>(
      "SELECT id FROM roles WHERE code = 'ADMIN' FOR UPDATE",
      [],
      connection,
    );
  }

  async lockUsers(ids: number[], connection: PoolConnection) {
    const sorted = [...new Set(ids)].sort((a, b) => a - b);
    await this.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE id IN (${sorted.map(() => '?').join(',')}) ORDER BY id FOR UPDATE`,
      sorted,
      connection,
    );
  }

  // 查询用户信息与分页列表
  async findById(
    id: number,
    connection: PoolConnection,
  ): Promise<CurrentUser | null> {
    const [row] = await this.execute<UserRow[]>(
      `${USER_SELECT} WHERE u.id = ?`,
      [id],
      connection,
    );
    return row ? this.mapUser(row) : null;
  }

  async list(query: ListUsersQuery) {
    const conditions: string[] = [];
    const values: (string | number)[] = [];
    if (query.keyword !== undefined) {
      // 使用显式转义字符，避免依赖 MySQL 的反斜杠 SQL 模式。
      const keyword = `%${query.keyword.replace(/[!%_]/g, '!$&')}%`;
      conditions.push(
        "(u.employee_no LIKE ? ESCAPE '!' OR u.real_name LIKE ? ESCAPE '!')",
      );
      values.push(keyword, keyword);
    }
    if (query.roleId !== undefined) {
      conditions.push('u.role_id = ?');
      values.push(query.roleId);
    }
    if (query.status !== undefined) {
      conditions.push('u.status = ?');
      values.push(query.status);
    }
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const [count] = await this.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM users u${where}`,
      values,
    );
    const rows = await this.execute<UserRow[]>(
      `${USER_SELECT}${where} ORDER BY u.created_at DESC, u.id DESC LIMIT ? OFFSET ?`,
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return {
      items: rows.map((row) => this.mapUser(row)),
      total: count.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  // 锁定并检查用户未完成的作业与责任任务
  async hasUnfinishedWork(id: number, connection: PoolConnection) {
    const permits = await this.execute<RowDataPacket[]>(
      `SELECT id FROM work_permits WHERE applicant_id = ? AND status IN ('PENDING','RETURNED','APPROVED','IN_PROGRESS','SUSPENDED','WITHDRAWN') ORDER BY id FOR UPDATE`,
      [id],
      connection,
    );
    const hazards = await this.execute<RowDataPacket[]>(
      `SELECT id FROM hazards WHERE assignee_id = ? AND status IN ('PENDING_RECTIFICATION','PENDING_REINSPECTION') ORDER BY id FOR UPDATE`,
      [id],
      connection,
    );
    return permits.length > 0 || hazards.length > 0;
  }

  // 按姓名或工号分页查询启用作业人员的精简信息
  async assignees(query: { page: number; pageSize: number; keyword?: string }) {
    const values: (string | number)[] = [];
    let where = " WHERE u.status=1 AND r.code='WORKER'";
    if (query.keyword !== undefined) {
      const keyword = `%${query.keyword.replace(/[!%_]/g, '!$&')}%`;
      where +=
        " AND (u.real_name LIKE ? ESCAPE '!' OR u.employee_no LIKE ? ESCAPE '!')";
      values.push(keyword, keyword);
    }
    const from = ' FROM users u JOIN roles r ON r.id=u.role_id';
    const [count] = await this.execute<CountRow[]>(
      'SELECT COUNT(*) AS total' + from + where,
      values,
    );
    const rows = await this.execute<UserRow[]>(
      'SELECT u.id,u.real_name,u.employee_no' +
        from +
        where +
        ' ORDER BY u.employee_no,u.id LIMIT ? OFFSET ?',
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return {
      items: rows.map((row) => ({
        id: row.id,
        realName: row.real_name,
        employeeNo: row.employee_no,
      })),
      total: count.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  // 写入用户账号及维护信息
  async create(
    dto: CreateUserDto,
    passwordHash: string,
    connection: PoolConnection,
  ) {
    const result = await this.execute<ResultSetHeader>(
      `INSERT INTO users (employee_no, real_name, role_id, password_hash, status, created_at, updated_at) VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [dto.employeeNo, dto.realName, dto.roleId, passwordHash],
      connection,
    );
    return result.insertId;
  }

  async update(id: number, dto: UpdateUserDto, connection: PoolConnection) {
    const fields: string[] = [];
    const values: (string | number)[] = [];
    if (dto.realName !== undefined) {
      fields.push('real_name = ?');
      values.push(dto.realName);
    }
    if (dto.roleId !== undefined) {
      fields.push('role_id = ?');
      values.push(dto.roleId);
    }
    if (dto.status !== undefined) {
      fields.push('status = ?');
      values.push(dto.status);
    }
    await this.execute<ResultSetHeader>(
      `UPDATE users SET ${fields.join(', ')}, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
      [...values, id],
      connection,
    );
  }

  // 更新用户密码哈希
  async resetPassword(
    id: number,
    passwordHash: string,
    connection: PoolConnection,
  ) {
    await this.execute<ResultSetHeader>(
      'UPDATE users SET password_hash = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
      [passwordHash, id],
      connection,
    );
  }

  // 转换用户字段与时间格式
  private mapUser(row: UserRow): CurrentUser {
    return {
      id: row.id,
      employeeNo: row.employee_no,
      realName: row.real_name,
      roleId: row.role_id,
      roleCode: row.role_code,
      roleName: row.role_name,
      status: row.status,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    };
  }
}
