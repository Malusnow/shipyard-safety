import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { hash } from 'bcryptjs';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { DatabaseModule } from './database.module';
import { DatabaseService } from './database.service';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), DatabaseModule],
})
class SeedModule {}

export async function seedDatabase(
  database: DatabaseService,
  config: ConfigService,
) {
  const employeeNo = config.getOrThrow<string>('ADMIN_EMPLOYEE_NO');
  const realName = config.getOrThrow<string>('ADMIN_REAL_NAME');
  const password = config.getOrThrow<string>('ADMIN_PASSWORD');

  if (!employeeNo.trim() || [...employeeNo].length > 32) {
    throw new Error('ADMIN_EMPLOYEE_NO 必须为非空白字符串，且不超过32字符');
  }
  if (!realName.trim() || [...realName].length > 50) {
    throw new Error('ADMIN_REAL_NAME 必须为非空白字符串，且不超过50字符');
  }
  if (
    !password.trim() ||
    [...password].length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new Error(
      'ADMIN_PASSWORD 必须至少8字符、非全空白，且 UTF-8 不超过72字节',
    );
  }

  await database.execute<ResultSetHeader>(
    `INSERT INTO roles (code, name, description) VALUES
       ('WORKER', '作业人员', '申请作业、执行整改'),
       ('APPROVER', '审批员', '作业前检查与审批'),
       ('SAFETY_MANAGER', '安全管理员', '安全监管、整改分配与复查'),
       ('ADMIN', '系统管理员', '账号及角色管理')
     ON DUPLICATE KEY UPDATE code = roles.code`,
    [],
  );

  const existing = await database.execute<RowDataPacket[]>(
    'SELECT id FROM users WHERE employee_no = ?',
    [employeeNo],
  );
  if (existing.length) {
    console.log('系统角色已初始化；指定工号已存在，保留原账号');
    return;
  }

  const passwordHash = await hash(password, 12);
  // 唯一键冲突时保持原记录，避免并发执行覆盖已有账号。
  await database.execute<ResultSetHeader>(
    `INSERT INTO users (employee_no, real_name, password_hash, role_id, status, created_at, updated_at)
     SELECT ?, ?, ?, id, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP() FROM roles WHERE code = 'ADMIN'
     ON DUPLICATE KEY UPDATE employee_no = users.employee_no`,
    [employeeNo, realName, passwordHash],
  );
  console.log('系统角色及初始管理员初始化完成');
}

async function main() {
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: false,
  });
  try {
    await seedDatabase(app.get(DatabaseService), app.get(ConfigService));
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(
      '数据库初始化失败：',
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  });
}
