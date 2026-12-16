import { Injectable } from '@nestjs/common';
import type { QueryResult, ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import type {
  CreateWorkLocationsDto,
  UpdateWorkLocationsDto,
  ListWorkLocationsQuery,
} from './dto/work-locations.dto';

interface ItemRow extends RowDataPacket {
  id: number;
  name: string;
  description: string | null;
  status: number;
  created_at: Date;
  updated_at: Date;
}

interface ActorRow extends RowDataPacket {
  status: number;
  role_code: string;
}

interface CountRow extends RowDataPacket {
  total: number;
}

@Injectable()
export class WorkLocationsRepository {
  constructor(private readonly database: DatabaseService) {}

  // 使用事务连接或连接池执行查询
  private async execute<T extends QueryResult>(
    sql: string,
    values: (string | number | null)[],
    connection?: PoolConnection,
  ): Promise<T> {
    if (connection) {
      const [rows] = await connection.execute<T>(sql, values);
      return rows;
    }
    return this.database.execute<T>(sql, values);
  }

  // 锁定并读取操作者当前身份
  async lockActor(id: number, connection: PoolConnection) {
    await this.execute<RowDataPacket[]>(
      'SELECT id FROM users WHERE id = ? FOR UPDATE',
      [id],
      connection,
    );
    const [actor] = await this.execute<ActorRow[]>(
      'SELECT u.status, r.code AS role_code FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?',
      [id],
      connection,
    );
    return actor;
  }

  // 查询作业地点选项、列表与详情
  options() {
    return this.execute<({ id: number; name: string } & RowDataPacket)[]>(
      'SELECT id, name FROM work_locations WHERE status = 1 ORDER BY id ASC',
      [],
    );
  }

  async list(query: ListWorkLocationsQuery) {
    const conditions: string[] = [];
    const values: (string | number)[] = [];
    if (query.keyword !== undefined) {
      conditions.push("name LIKE ? ESCAPE '!'");
      values.push(`%${query.keyword.replace(/[!%_]/g, '!$&')}%`);
    }
    if (query.status !== undefined) {
      conditions.push('status = ?');
      values.push(query.status);
    }
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const [count] = await this.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM work_locations${where}`,
      values,
    );
    const rows = await this.execute<ItemRow[]>(
      `SELECT * FROM work_locations${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return {
      items: rows.map((row) => this.mapItem(row)),
      total: count.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findById(id: number, connection: PoolConnection, lock = false) {
    const [row] = await this.execute<ItemRow[]>(
      `SELECT * FROM work_locations WHERE id = ?${lock ? ' FOR UPDATE' : ''}`,
      [id],
      connection,
    );
    return row ? this.mapItem(row) : null;
  }

  // 锁定作业地点供申请创建校验
  async lockById(id: number, connection: PoolConnection) {
    const [row] = await this.execute<ItemRow[]>(
      'SELECT * FROM work_locations WHERE id = ? FOR UPDATE',
      [id],
      connection,
    );
    return row;
  }

  // 写入作业地点维护数据
  async create(dto: CreateWorkLocationsDto, connection: PoolConnection) {
    const result = await this.execute<ResultSetHeader>(
      'INSERT INTO work_locations (name, description, status, created_at, updated_at) VALUES (?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())',
      [dto.name, dto.description ?? null],
      connection,
    );
    return result.insertId;
  }

  async update(
    id: number,
    dto: UpdateWorkLocationsDto,
    connection: PoolConnection,
  ) {
    const fields: string[] = [];
    const values: (string | number | null)[] = [];
    if (dto.name !== undefined) {
      fields.push('name = ?');
      values.push(dto.name);
    }
    if (dto.description !== undefined) {
      fields.push('description = ?');
      values.push(dto.description);
    }
    if (dto.status !== undefined) {
      fields.push('status = ?');
      values.push(dto.status);
    }
    await this.execute<ResultSetHeader>(
      `UPDATE work_locations SET ${fields.join(', ')}, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
      [...values, id],
      connection,
    );
  }

  async delete(id: number, connection: PoolConnection) {
    await this.execute<ResultSetHeader>(
      'DELETE FROM work_locations WHERE id = ?',
      [id],
      connection,
    );
  }

  // 转换作业地点字段与时间格式
  private mapItem(row: ItemRow) {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      status: row.status,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    };
  }
}
