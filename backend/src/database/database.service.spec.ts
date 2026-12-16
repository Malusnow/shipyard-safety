import { ConfigService } from '@nestjs/config';
import { createPool } from 'mysql2/promise';
import { DatabaseService } from './database.service';

jest.mock('mysql2/promise', () => ({ createPool: jest.fn() }));

describe('DatabaseService transactions', () => {
  const connection = {
    query: jest.fn(),
    beginTransaction: jest.fn(),
    commit: jest.fn(),
    rollback: jest.fn(),
    release: jest.fn(),
  };
  let database: DatabaseService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(createPool).mockReturnValue({
      getConnection: jest.fn().mockResolvedValue(connection),
    } as unknown as ReturnType<typeof createPool>);
    database = new DatabaseService({
      getOrThrow: () => 'test',
    } as unknown as ConfigService);
  });

  it('commits and releases on success', async () => {
    await expect(
      database.transaction(() => Promise.resolve('result')),
    ).resolves.toBe('result');
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('rolls back and releases on failure', async () => {
    const error = new Error('failed');
    await expect(
      database.transaction(() => Promise.reject(error)),
    ).rejects.toBe(error);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('starts an explicit read-only repeatable-read snapshot and releases it', async () => {
    await expect(
      database.readSnapshot(() => Promise.resolve('snapshot')),
    ).resolves.toBe('snapshot');
    expect(connection.query.mock.calls).toEqual([
      ['SET TRANSACTION ISOLATION LEVEL REPEATABLE READ'],
      ['START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY'],
    ]);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('rolls back a failed snapshot without swallowing errors', async () => {
    const error = new Error('aggregate failed');
    await expect(
      database.readSnapshot(() => Promise.reject(error)),
    ).rejects.toBe(error);
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.release).toHaveBeenCalledTimes(1);
  });
});
