import { ConfigService } from '@nestjs/config';
import { compare } from 'bcryptjs';
import { DatabaseService } from './database.service';
import { seedDatabase } from './seed';

describe('database initialization', () => {
  const config = {
    ADMIN_EMPLOYEE_NO: 'initial-admin',
    ADMIN_REAL_NAME: '初始管理员',
    ADMIN_PASSWORD: 'test-password',
  };
  let database: DatabaseService;
  let execute: jest.SpyInstance;

  beforeEach(() => {
    database = Object.create(DatabaseService.prototype) as DatabaseService;
    execute = jest.spyOn(database, 'execute');
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates the administrator with a verifiable bcrypt hash', async () => {
    execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce({});
    await seedDatabase(database, new ConfigService(config));
    const [sql, values] = execute.mock.calls[2] as [string, string[]];
    expect(sql).toContain("WHERE code = 'ADMIN'");
    expect(values.slice(0, 2)).toEqual([
      config.ADMIN_EMPLOYEE_NO,
      config.ADMIN_REAL_NAME,
    ]);
    expect(values[2]).not.toBe(config.ADMIN_PASSWORD);
    expect(await compare(config.ADMIN_PASSWORD, values[2])).toBe(true);
  });

  it('preserves an existing account without issuing an account write', async () => {
    execute.mockResolvedValueOnce({}).mockResolvedValueOnce([{ id: 42 }]);
    await seedDatabase(database, new ConfigService(config));
    expect(execute).toHaveBeenCalledTimes(2);
    expect(execute.mock.calls[1]).toEqual([
      'SELECT id FROM users WHERE employee_no = ?',
      [config.ADMIN_EMPLOYEE_NO],
    ]);
  });

  it.each([
    { ADMIN_EMPLOYEE_NO: '' },
    { ADMIN_EMPLOYEE_NO: 'a'.repeat(33) },
    { ADMIN_REAL_NAME: ' ' },
    { ADMIN_REAL_NAME: 'a'.repeat(51) },
    { ADMIN_PASSWORD: '' },
    { ADMIN_PASSWORD: 'short' },
    { ADMIN_PASSWORD: '密'.repeat(25) },
  ])('rejects invalid configuration before writing: %j', async (override) => {
    await expect(
      seedDatabase(database, new ConfigService({ ...config, ...override })),
    ).rejects.toThrow();
    expect(execute).not.toHaveBeenCalled();
  });

  it('propagates database failures', async () => {
    execute.mockRejectedValue(new Error('database unavailable'));
    await expect(
      seedDatabase(database, new ConfigService(config)),
    ).rejects.toThrow('database unavailable');
  });
});
