import { Injectable } from '@nestjs/common';
import type { RowDataPacket } from 'mysql2';
import { DatabaseService } from '../../database/database.service';

interface LoginUserRow extends RowDataPacket {
  id: number;
  employee_no: string;
  password_hash: string;
  real_name: string;
  role_id: number;
  role_code: string;
  role_name: string;
  status: number;
  created_at: Date;
  updated_at: Date;
}

@Injectable()
export class AuthRepository {
  constructor(private readonly database: DatabaseService) {}

  async findByEmployeeNo(employeeNo: string) {
    const [row] = await this.database.execute<LoginUserRow[]>(
      `SELECT u.id, u.employee_no, u.password_hash, u.real_name, u.role_id,
              r.code AS role_code, r.name AS role_name, u.status,
              u.created_at, u.updated_at
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.employee_no = ?`,
      [employeeNo],
    );
    if (!row) return null;

    return {
      passwordHash: row.password_hash,
      user: {
        id: row.id,
        employeeNo: row.employee_no,
        realName: row.real_name,
        roleId: row.role_id,
        roleCode: row.role_code,
        roleName: row.role_name,
        status: row.status,
        createdAt: row.created_at.toISOString(),
        updatedAt: row.updated_at.toISOString(),
      },
    };
  }
}
