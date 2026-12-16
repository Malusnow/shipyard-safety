import { WorkLocationsService } from './work-locations.service';
import { WorkLocationsRepository } from './work-locations.repository';
import { DatabaseService } from '../../database/database.service';
import type { PoolConnection } from 'mysql2/promise';

describe('WorkLocationsService', () => {
  const connection = {} as PoolConnection;
  const item = { id: 2, name: 'test', description: null, status: 1 };
  const repository = {
    lockActor: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const transaction = jest.fn(
    (work: (connection: PoolConnection) => Promise<unknown>) =>
      work(connection),
  );
  const service = new WorkLocationsService(
    repository as unknown as WorkLocationsRepository,
    { transaction } as unknown as DatabaseService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repository.lockActor.mockResolvedValue({
      status: 1,
      role_code: 'SAFETY_MANAGER',
    });
    repository.findById.mockResolvedValue(item);
    repository.create.mockResolvedValue(2);
  });

  it('creates and reads back inside transaction', async () => {
    await expect(service.create(1, { name: 'test' })).resolves.toEqual(item);
    expect(repository.create).toHaveBeenCalledWith(
      { name: 'test' },
      connection,
    );
  });

  it('allows clearing description and disabling', async () => {
    await service.update(1, 2, { description: null, status: 0 });
    expect(repository.findById).toHaveBeenCalledWith(2, connection, true);
    expect(repository.update).toHaveBeenCalledWith(
      2,
      { description: null, status: 0 },
      connection,
    );
  });

  it('rejects empty patch before starting transaction', () => {
    expect(() => service.update(1, 2, {})).toThrow('至少提供');
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each([
    undefined,
    { status: 0, role_code: 'SAFETY_MANAGER' },
    { status: 1, role_code: 'ADMIN' },
  ])('rechecks actor before writing: %j', async (actor) => {
    repository.lockActor.mockResolvedValue(actor);
    await expect(service.delete(1, 2)).rejects.toThrow();
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('rejects missing target', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(service.delete(1, 2)).rejects.toThrow('不存在');
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('propagates foreign key rejection', async () => {
    const error = { code: 'ER_ROW_IS_REFERENCED_2' };
    repository.delete.mockRejectedValueOnce(error);
    await expect(service.delete(1, 2)).rejects.toBe(error);
  });
});
