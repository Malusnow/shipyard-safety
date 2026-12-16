import { compare } from 'bcryptjs';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

const admin = { id: 1, roleId: 4, roleCode: 'ADMIN', status: 1 };

const worker = { id: 2, roleId: 1, roleCode: 'WORKER', status: 1 };

describe('UsersService', () => {
  const connection = {} as PoolConnection;
  const repository = {
    lockAdminRole: jest.fn(),
    lockUsers: jest.fn(),
    findById: jest.fn(),
    role: jest.fn(),
    hasUnfinishedWork: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    resetPassword: jest.fn(),
  };
  const database = {
    transaction: jest.fn((work: (c: PoolConnection) => Promise<unknown>) =>
      work(connection),
    ),
  };
  const service = new UsersService(
    repository as unknown as UsersRepository,
    database as unknown as DatabaseService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findById.mockImplementation((id: number) =>
      id === 1 ? admin : worker,
    );
    repository.role.mockResolvedValue({ id: 2 });
    repository.hasUnfinishedWork.mockResolvedValue(false);
  });

  it('rejects empty updates before opening a transaction', async () => {
    await expect(service.update(1, 2, {})).rejects.toMatchObject({
      status: 400,
    });
    expect(database.transaction).not.toHaveBeenCalled();
  });

  it.each([{ status: 0 }, { roleId: 1 }])('protects self: %j', async (dto) => {
    await expect(service.update(1, 1, dto)).rejects.toMatchObject({
      status: 409,
    });
    expect(repository.update).not.toHaveBeenCalled();
  });

  it.each([{ status: 0 }, { roleId: 2 }])(
    'allows changing another administrator: %j',
    async (dto) => {
      repository.findById.mockImplementation((id: number) => ({
        ...admin,
        id,
      }));
      await service.update(1, 3, dto);
      expect(repository.update).toHaveBeenCalledWith(3, dto, connection);
      expect(repository.hasUnfinishedWork).not.toHaveBeenCalled();
    },
  );

  it.each([{ realName: '新姓名' }, { roleId: 4 }, { status: 1 }])(
    'allows harmless self updates: %j',
    async (dto) => {
      await service.update(1, 1, dto);
      expect(repository.update).toHaveBeenCalledWith(1, dto, connection);
    },
  );

  it('locks the ADMIN role and user rows before rechecking the actor', async () => {
    await service.update(1, 2, { realName: '新姓名' });
    expect(repository.lockAdminRole).toHaveBeenCalledWith(connection);
    expect(repository.lockUsers).toHaveBeenCalledWith([1, 2], connection);
    expect(repository.lockAdminRole.mock.invocationCallOrder[0]).toBeLessThan(
      repository.lockUsers.mock.invocationCallOrder[0],
    );
    expect(repository.lockUsers.mock.invocationCallOrder[0]).toBeLessThan(
      repository.findById.mock.invocationCallOrder[0],
    );
    expect(repository.findById).toHaveBeenNthCalledWith(1, 1, connection);
  });

  it.each([{ status: 0 }, { roleId: 2 }])(
    'blocks unfinished tasks: %j',
    async (dto) => {
      repository.hasUnfinishedWork.mockResolvedValue(true);
      await expect(service.update(1, 2, dto)).rejects.toMatchObject({
        response: { code: 'IN_USE' },
      });
      expect(repository.update).not.toHaveBeenCalled();
    },
  );

  it('allows name updates without task checks', async () => {
    await service.update(1, 2, { realName: '新姓名' });
    expect(repository.hasUnfinishedWork).not.toHaveBeenCalled();
    expect(repository.update).toHaveBeenCalledWith(
      2,
      { realName: '新姓名' },
      connection,
    );
  });

  it('allows role changes without unfinished tasks', async () => {
    await service.update(1, 2, { roleId: 2 });
    expect(repository.hasUnfinishedWork).toHaveBeenCalledWith(2, connection);
    expect(repository.update).toHaveBeenCalled();
  });

  it.each([
    { actor: null, status: 401 },
    { actor: { ...admin, status: 0 }, status: 401 },
    { actor: worker, status: 403 },
  ])('rechecks actor under locks: %j', async ({ actor, status }) => {
    repository.findById.mockResolvedValueOnce(actor);
    await expect(
      service.update(1, 2, { realName: '测试' }),
    ).rejects.toMatchObject({ status });
    expect(repository.lockAdminRole).toHaveBeenCalledWith(connection);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects missing users', async () => {
    repository.findById
      .mockResolvedValueOnce(admin)
      .mockResolvedValueOnce(null);
    await expect(service.update(1, 2, { status: 0 })).rejects.toMatchObject({
      status: 404,
    });
  });

  it('rejects invalid roles', async () => {
    repository.role.mockResolvedValueOnce(undefined);
    await expect(service.update(1, 2, { roleId: 99 })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('creates users with verifiable bcrypt cost 12', async () => {
    repository.create.mockResolvedValue(2);
    const dto = {
      employeeNo: 'test',
      realName: '测试',
      roleId: 1,
      password: 'test-password',
    };
    await service.create(1, dto);
    const passwordHash = (
      repository.create.mock.calls as unknown as [unknown, string][]
    )[0][1];
    expect(passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(await compare(dto.password, passwordHash)).toBe(true);
  });

  it('resets passwords and returns null', async () => {
    expect(await service.resetPassword(1, 2, 'new-password')).toBeNull();
    expect(
      await compare(
        'new-password',
        (
          repository.resetPassword.mock.calls as unknown as [unknown, string][]
        )[0][1],
      ),
    ).toBe(true);
  });
});
