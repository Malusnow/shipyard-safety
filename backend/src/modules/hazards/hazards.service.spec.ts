import { HazardsService } from './hazards.service';
import { DatabaseService } from '../../database/database.service';
import { UsersRepository } from '../users/users.repository';
import { PermitsRepository } from '../permits/permits.repository';
import { HazardsRepository } from './hazards.repository';
describe('HazardsService patrol', () => {
  const connection = {};
  const database = {
    transaction: jest.fn((work: (c: object) => Promise<unknown>) =>
      work(connection),
    ),
  };
  const users = { lockUsers: jest.fn(), findById: jest.fn() };
  const permits = { lock: jest.fn(), control: jest.fn(), find: jest.fn() };
  const hazards = { createPatrol: jest.fn(), find: jest.fn() };
  const service = new HazardsService(
    database as unknown as DatabaseService,
    users as unknown as UsersRepository,
    permits as unknown as PermitsRepository,
    hazards as unknown as HazardsRepository,
  );
  const dto = {
    permitId: 2,
    title: '隐患',
    description: '描述',
    severity: 'MAJOR' as const,
  };
  beforeEach(() => {
    jest.clearAllMocks();
    users.findById.mockResolvedValue({ status: 1, roleCode: 'SAFETY_MANAGER' });
    permits.lock.mockResolvedValue({
      id: 2,
      locationId: 3,
      status: 'IN_PROGRESS',
    });
    hazards.createPatrol.mockResolvedValue(4);
    hazards.find.mockResolvedValue({ id: 4 });
  });
  it('derives context without automatically suspending major hazards', async () => {
    const result = await service.create(1, dto);
    expect(result.permit).toMatchObject({ id: 2, status: 'IN_PROGRESS' });
    expect(hazards.createPatrol).toHaveBeenCalledWith(2, 3, 1, dto, connection);
    expect(permits.control).not.toHaveBeenCalled();
    expect(users.lockUsers.mock.invocationCallOrder[0]).toBeLessThan(
      permits.lock.mock.invocationCallOrder[0],
    );
  });
  it('suspends on the same connection when explicitly requested', async () => {
    await service.create(1, { ...dto, suspendPermit: true, reason: '原因' });
    expect(permits.control).toHaveBeenCalledWith(
      2,
      'SUSPENDED',
      1,
      '原因',
      expect.any(Date),
      connection,
    );
  });
  it.each(['APPROVED', 'COMPLETED', 'TERMINATED', 'CANCELLED'])(
    'rejects patrol for %s',
    async (status) => {
      permits.lock.mockResolvedValue({ status });
      await expect(service.create(1, dto)).rejects.toMatchObject({
        status: 409,
      });
      expect(hazards.createPatrol).not.toHaveBeenCalled();
    },
  );
  it('allows suspended patrol but rejects suspending again', async () => {
    permits.lock.mockResolvedValue({
      id: 2,
      locationId: 3,
      status: 'SUSPENDED',
    });
    await service.create(1, dto);
    await expect(
      service.create(1, { ...dto, suspendPermit: true, reason: '原因' }),
    ).rejects.toMatchObject({ status: 409 });
  });
  it.each([null, { status: 0 }, { status: 1, roleCode: 'WORKER' }])(
    'rechecks actor %j',
    async (actor) => {
      users.findById.mockResolvedValue(actor);
      await expect(service.create(1, dto)).rejects.toThrow();
      expect(permits.lock).not.toHaveBeenCalled();
    },
  );
  it('propagates write failure without advancing permit', async () => {
    hazards.createPatrol.mockRejectedValueOnce(new Error('insert failed'));
    await expect(
      service.create(1, { ...dto, suspendPermit: true, reason: '原因' }),
    ).rejects.toThrow('insert failed');
    expect(permits.control).not.toHaveBeenCalled();
  });
});
