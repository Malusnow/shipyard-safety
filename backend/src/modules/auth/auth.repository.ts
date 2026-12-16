import { Injectable } from '@nestjs/common';
import type { PoolConnection } from 'mysql2/promise';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { DatabaseService } from '../../database/database.service';
import type { CurrentUser, RoleCode } from './auth.types';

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

interface PasswordAccountRow extends RowDataPacket {
  id: number;
  status: number;
  password_hash: string;
}

interface LoginUserRow extends UserRow {
  password_hash: string;
}

const USER_QUERY = `SELECT u.id, u.employee_no, u.real_name, u.role_id,
                          r.code AS role_code, r.name AS role_name, u.status,
                          u.created_at, u.updated_at`;

const USER_ROLES_JOIN = 'FROM users u JOIN roles r ON r.id = u.role_id';

@Injectable()
export class AuthRepository {
  constructor(private readonly database: DatabaseService) {}

  // 使用同一事务连接锁定账号并更新个人密码
  async lockAccount(id: number, connection: PoolConnection) {
    const [rows] = await connection.execute<PasswordAccountRow[]>(
      'SELECT id, status, password_hash FROM users WHERE id = ? FOR UPDATE',
      [id],
    );
    return rows[0];
  }

  async updatePassword(
    id: number,
    passwordHash: string,
    connection: PoolConnection,
  ) {
    await connection.execute<ResultSetHeader>(
      'UPDATE users SET password_hash = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
      [passwordHash, id],
    );
  }

  // 查询登录账号与当前用户信息
  async findByEmployeeNo(employeeNo: string) {
    const [row] = await this.database.execute<LoginUserRow[]>(
      `${USER_QUERY}, u.password_hash
       ${USER_ROLES_JOIN}
       WHERE u.employee_no = ?`,
      [employeeNo],
    );
    if (!row) return null;

    return {
      passwordHash: row.password_hash,
      user: this.mapUser(row),
    };
  }

  async findById(id: number): Promise<CurrentUser | null> {
    const [row] = await this.database.execute<UserRow[]>(
      `${USER_QUERY} ${USER_ROLES_JOIN} WHERE u.id = ?`,
      [id],
    );
    return row ? this.mapUser(row) : null;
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
