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

describe('HazardsService management', () => {
  const connection = {};
  const database = {
    transaction: jest.fn((work: (c: object) => Promise<unknown>) =>
      work(connection),
    ),
  };
  const users = { lockUsers: jest.fn(), findById: jest.fn() };
  const permits = { lock: jest.fn() };
  const hazards = {
    permitId: jest.fn(),
    lock: jest.fn(),
    assign: jest.fn(),
    current: jest.fn(),
    accessible: jest.fn(),
    attempts: jest.fn(),
    list: jest.fn(),
  };
  const service = new HazardsService(
    database as unknown as DatabaseService,
    users as unknown as UsersRepository,
    permits as unknown as PermitsRepository,
    hazards as unknown as HazardsRepository,
  );
  const user = {
    id: 2,
    roleCode: 'WORKER' as const,
    employeeNo: 'W2',
    realName: '人员',
    roleId: 1,
    roleName: '作业人员',
    status: 1,
    createdAt: '',
    updatedAt: '',
  };

  beforeEach(() => {
    jest.resetAllMocks();
    database.transaction.mockImplementation((work) => work(connection));
    users.findById.mockImplementation((id: number) =>
      Promise.resolve(
        id === 1
          ? { status: 1, roleCode: 'SAFETY_MANAGER' }
          : { status: 1, roleCode: 'WORKER' },
      ),
    );
    hazards.permitId.mockResolvedValue(3);
    hazards.lock.mockResolvedValue({ status: 'UNASSIGNED', assignee_id: null });
    hazards.current.mockResolvedValue({ id: 4 });
  });

  it('locks users before permit and hazard, and writes on the same connection', async () => {
    await service.assign(1, 4, 2);
    expect(users.lockUsers).toHaveBeenCalledWith([1, 2], connection);
    expect(users.lockUsers.mock.invocationCallOrder[0]).toBeLessThan(
      permits.lock.mock.invocationCallOrder[0],
    );
    expect(permits.lock.mock.invocationCallOrder[0]).toBeLessThan(
      hazards.lock.mock.invocationCallOrder[0],
    );
    expect(hazards.assign).toHaveBeenCalledWith(4, 2, 1, connection);
  });

  it('refuses an already assigned first assignment', async () => {
    hazards.lock.mockResolvedValue({
      status: 'PENDING_RECTIFICATION',
      assignee_id: 2,
    });
    await expect(service.assign(1, 4, 2)).rejects.toThrow('隐患已分配，请刷新');
    expect(hazards.assign).not.toHaveBeenCalled();
  });

  it('keeps assignment metadata for the current assignee', async () => {
    hazards.lock.mockResolvedValue({
      status: 'PENDING_RECTIFICATION',
      assignee_id: 2,
    });
    await expect(service.assign(1, 4, 2, true)).resolves.toEqual({ id: 4 });
    expect(hazards.assign).not.toHaveBeenCalled();
  });

  it.each(['UNASSIGNED', 'PENDING_REINSPECTION', 'CLOSED'])(
    'refuses reassigning %s',
    async (status) => {
      hazards.lock.mockResolvedValue({ status, assignee_id: 2 });
      await expect(service.assign(1, 4, 3, true)).rejects.toMatchObject({
        status: 409,
      });
      expect(hazards.assign).not.toHaveBeenCalled();
    },
  );

  it.each([
    null,
    { status: 0, roleCode: 'WORKER' },
    { status: 1, roleCode: 'APPROVER' },
  ])('refuses unavailable assignee %j', async (target) => {
    users.findById
      .mockResolvedValueOnce({ status: 1, roleCode: 'SAFETY_MANAGER' })
      .mockResolvedValueOnce(target);
    await expect(service.assign(1, 4, 2)).rejects.toMatchObject({
      status: 400,
    });
    expect(permits.lock).not.toHaveBeenCalled();
  });

  it('limits a former rectifier to own attempts', async () => {
    hazards.accessible.mockResolvedValue({
      hazard: { id: 4, permitId: 3, assigneeId: 5 },
      applicantId: 6,
      permitStatus: 'TERMINATED',
    });
    await service.detail(user, 4);
    expect(hazards.attempts).toHaveBeenCalledWith(4, 2);
  });

  it.each(['owner', 'current', 'manager', 'approver'])(
    'returns full history to %s',
    async (kind) => {
      hazards.accessible.mockResolvedValue({
        hazard: { id: 4, permitId: 3, assigneeId: kind === 'current' ? 2 : 5 },
        applicantId: kind === 'owner' ? 2 : 6,
        permitStatus: 'RETURNED',
      });
      const roleCode =
        kind === 'manager'
          ? ('SAFETY_MANAGER' as const)
          : kind === 'approver'
            ? ('APPROVER' as const)
            : ('WORKER' as const);
      await service.detail({ ...user, roleCode }, 4);
      expect(hazards.attempts).toHaveBeenCalledWith(4, undefined);
    },
  );

  it('does not query history for inaccessible details', async () => {
    hazards.accessible.mockResolvedValue(null);
    await expect(service.detail(user, 4)).rejects.toMatchObject({
      status: 404,
    });
    expect(hazards.attempts).not.toHaveBeenCalled();
  });

  it('rejects non-worker scopes', () => {
    expect(() =>
      service.list(
        { ...user, roleCode: 'SAFETY_MANAGER' },
        { page: 1, pageSize: 20, scope: 'assigned' },
      ),
    ).toThrow('scope 仅作业人员可用');
  });
});

describe('HazardsService closure', () => {
  const connection = {};
  const database = {
    transaction: jest.fn((work: (c: object) => Promise<unknown>) =>
      work(connection),
    ),
  };
  const users = { lockUsers: jest.fn(), findById: jest.fn() };
  const permits = { lock: jest.fn() };
  const hazards = {
    permitId: jest.fn(),
    lock: jest.fn(),
    participated: jest.fn(),
    latestRectification: jest.fn(),
    createRectification: jest.fn(),
    createReinspection: jest.fn(),
    updateClosure: jest.fn(),
    current: jest.fn(),
  };
  const service = new HazardsService(
    database as unknown as DatabaseService,
    users as unknown as UsersRepository,
    permits as unknown as PermitsRepository,
    hazards as unknown as HazardsRepository,
  );
  const user = { id: 2 } as Parameters<HazardsService['rectify']>[0];
  const review = {
    rectificationId: 7,
    result: 'PASSED' as const,
    opinion: '意见',
  };

  beforeEach(() => {
    jest.resetAllMocks();
    database.transaction.mockImplementation((work) => work(connection));
    users.findById.mockResolvedValue({ status: 1, roleCode: 'WORKER' });
    hazards.permitId.mockResolvedValue(3);
    permits.lock.mockResolvedValue({ applicantId: 9 });
    hazards.lock.mockResolvedValue({
      status: 'PENDING_RECTIFICATION',
      assignee_id: 2,
    });
    hazards.createRectification.mockResolvedValue({ id: 7 });
    hazards.latestRectification.mockResolvedValue({
      id: 7,
      reinspection_id: null,
    });
  });

  it('writes submission on one connection in lock order', async () => {
    await service.rectify(user, 4, { content: '完成' });
    expect(users.lockUsers).toHaveBeenCalledWith([2], connection);
    expect(users.lockUsers.mock.invocationCallOrder[0]).toBeLessThan(
      permits.lock.mock.invocationCallOrder[0],
    );
    expect(permits.lock.mock.invocationCallOrder[0]).toBeLessThan(
      hazards.lock.mock.invocationCallOrder[0],
    );
    expect(hazards.createRectification).toHaveBeenCalledWith(
      4,
      2,
      '完成',
      connection,
    );
    expect(hazards.updateClosure).toHaveBeenCalledWith(
      4,
      'PENDING_REINSPECTION',
      connection,
    );
  });

  it.each(['UNASSIGNED', 'PENDING_REINSPECTION', 'CLOSED'])(
    'rejects submission in %s',
    async (status) => {
      hazards.lock.mockResolvedValue({ status, assignee_id: 2 });
      await expect(
        service.rectify(user, 4, { content: '完成' }),
      ).rejects.toMatchObject({ status: 409 });
      expect(hazards.createRectification).not.toHaveBeenCalled();
    },
  );

  it.each([false, true])(
    'rejects noncurrent rectifier; historical participation=%s',
    async (history) => {
      hazards.lock.mockResolvedValue({
        status: 'PENDING_RECTIFICATION',
        assignee_id: 5,
      });
      hazards.participated.mockResolvedValue(history);
      await expect(
        service.rectify(user, 4, { content: '完成' }),
      ).rejects.toMatchObject({ status: history ? 403 : 404 });
    },
  );

  it('rejects applicant submitting for someone else', async () => {
    hazards.lock.mockResolvedValue({
      status: 'PENDING_RECTIFICATION',
      assignee_id: 5,
    });
    permits.lock.mockResolvedValue({ applicantId: 2 });
    await expect(
      service.rectify(user, 4, { content: '完成' }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it.each([
    null,
    { status: 0, roleCode: 'WORKER' },
    { status: 1, roleCode: 'ADMIN' },
  ])('rechecks submission identity %j', async (actor) => {
    users.findById.mockResolvedValue(actor);
    await expect(
      service.rectify(user, 4, { content: '完成' }),
    ).rejects.toMatchObject({ status: actor?.status === 1 ? 403 : 401 });
    expect(permits.lock).not.toHaveBeenCalled();
  });

  it.each(['PASSED', 'FAILED'] as const)(
    'records %s without assigning or controlling work',
    async (result) => {
      users.findById.mockResolvedValue({
        status: 1,
        roleCode: 'SAFETY_MANAGER',
      });
      hazards.lock.mockResolvedValue({ status: 'PENDING_REINSPECTION' });
      await service.reinspect(1, 4, { ...review, result });
      expect(hazards.createReinspection).toHaveBeenCalledWith(
        1,
        { ...review, result },
        connection,
      );
      expect(hazards.updateClosure).toHaveBeenCalledWith(
        4,
        result === 'PASSED' ? 'CLOSED' : 'PENDING_RECTIFICATION',
        connection,
      );
    },
  );

  it.each([
    null,
    { id: 6, reinspection_id: null },
    { id: 7, reinspection_id: 8 },
  ])('rejects stale or reviewed attempt %j', async (latest) => {
    users.findById.mockResolvedValue({ status: 1, roleCode: 'SAFETY_MANAGER' });
    hazards.lock.mockResolvedValue({ status: 'PENDING_REINSPECTION' });
    hazards.latestRectification.mockResolvedValue(latest);
    await expect(service.reinspect(1, 4, review)).rejects.toMatchObject({
      status: 409,
    });
    expect(hazards.createReinspection).not.toHaveBeenCalled();
  });

  it.each([
    null,
    { status: 0, roleCode: 'SAFETY_MANAGER' },
    { status: 1, roleCode: 'WORKER' },
  ])('rechecks reinspection identity %j', async (actor) => {
    users.findById.mockResolvedValue(actor);
    await expect(service.reinspect(1, 4, review)).rejects.toMatchObject({
      status: actor?.status === 1 ? 403 : 401,
    });
    expect(permits.lock).not.toHaveBeenCalled();
  });

  it.each(['UNASSIGNED', 'PENDING_RECTIFICATION', 'CLOSED'])(
    'rejects review in %s',
    async (status) => {
      users.findById.mockResolvedValue({
        status: 1,
        roleCode: 'SAFETY_MANAGER',
      });
      hazards.lock.mockResolvedValue({ status });
      await expect(service.reinspect(1, 4, review)).rejects.toMatchObject({
        status: 409,
      });
      expect(hazards.latestRectification).not.toHaveBeenCalled();
      expect(hazards.createReinspection).not.toHaveBeenCalled();
    },
  );

  it('returns 404 for nonexistent hazards in both actions', async () => {
    hazards.permitId.mockResolvedValue(null);
    await expect(
      service.rectify(user, 4, { content: '完成' }),
    ).rejects.toMatchObject({ status: 404 });
    users.findById.mockResolvedValue({ status: 1, roleCode: 'SAFETY_MANAGER' });
    await expect(service.reinspect(1, 4, review)).rejects.toMatchObject({
      status: 404,
    });
    expect(permits.lock).not.toHaveBeenCalled();
  });

  it('propagates a write failure', async () => {
    hazards.createRectification.mockRejectedValue(new Error('write failed'));
    await expect(service.rectify(user, 4, { content: '完成' })).rejects.toThrow(
      'write failed',
    );
    expect(hazards.updateClosure).not.toHaveBeenCalled();
  });
});
