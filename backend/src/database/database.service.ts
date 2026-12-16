import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool, Pool, type PoolConnection } from 'mysql2/promise';
import type { QueryResult } from 'mysql2';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor(private readonly config: ConfigService) {
    this.pool = createPool({
      host: this.config.getOrThrow<string>('DB_HOST'),
      port: Number(this.config.getOrThrow('DB_PORT')),
      user: this.config.getOrThrow<string>('DB_USER'),
      password: this.config.getOrThrow<string>('DB_PASSWORD'),
      database: this.config.getOrThrow<string>('DB_NAME'),
      connectionLimit: 10,
      waitForConnections: true,
      timezone: 'Z',
      allowPublicKeyRetrieval: true,
    });
  }

  // 检查数据库连接
  async ping(): Promise<void> {
    await this.pool.execute('SELECT 1');
  }

  // 执行参数化查询
  async execute<T extends QueryResult>(
    sql: string,
    values: (string | number | boolean | Date | null)[],
  ): Promise<T> {
    const [rows] = await this.pool.execute<T>(sql, values);
    return rows;
  }

  // 关闭数据库连接池
  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  // 管理事务提交、回滚与连接释放
  async transaction<T>(
    work: (connection: PoolConnection) => Promise<T>,
  ): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await work(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}
