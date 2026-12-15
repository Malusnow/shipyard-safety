import { PermitsService } from './permits.service';
import { PermitsRepository } from './permits.repository';
import { DatabaseService } from '../../database/database.service';
import { UsersRepository } from '../users/users.repository';
import { WorkTypesRepository } from '../basic-data/work-types.repository';
import { WorkLocationsRepository } from '../basic-data/work-locations.repository';
import { HazardsRepository } from '../hazards/hazards.repository';
import type { CurrentUser } from '../auth/auth.types';
import type { Permit } from './permits.types';
const worker = { id: 1, status: 1, roleCode: 'WORKER' } as CurrentUser;
const input = {
  workTypeId: 1,
  locationId: 1,
  title: '申请',
  description: '说明',
  safetyMeasures: '措施',
  plannedStartAt: '2099-01-01T00:00:00Z',
  plannedEndAt: '2099-01-02T00:00:00Z',
};
describe('PermitsService', () => {
  const connection = {};
  const repo = {
    lock: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    edit: jest.fn(),
    status: jest.fn(),
    approve: jest.fn(),
    approvals: jest.fn(),
    hasApproval: jest.fn(),
  };
  const users = { lockUsers: jest.fn(), findById: jest.fn() };
  const types = { lockById: jest.fn() },
    locations = { lockById: jest.fn() };
  const hazards = {
    hasOpen: jest.fn(),
    createApproval: jest.fn(),
    forPermit: jest.fn(),
  };
  const database = {
    transaction: jest.fn((work: (c: object) => Promise<unknown>) =>
      work(connection),
    ),
  };
  const service = new PermitsService(
    repo as unknown as PermitsRepository,
    database as unknown as DatabaseService,
    users as unknown as UsersRepository,
    types as unknown as WorkTypesRepository,
    locations as unknown as WorkLocationsRepository,
    hazards as unknown as HazardsRepository,
  );
  let permit: Permit;
  beforeEach(() => {
    jest.resetAllMocks();
    database.transaction.mockImplementation((work) => work(connection));
    permit = { ...input, id: 2, applicantId: 1, status: 'PENDING' } as Permit;
    repo.lock.mockResolvedValue(permit);
    repo.find.mockResolvedValue(permit);
    repo.create.mockResolvedValue(2);
    repo.approvals.mockResolvedValue([]);
    users.findById.mockResolvedValue(worker);
    types.lockById.mockResolvedValue({ status: 1 });
    locations.lockById.mockResolvedValue({ status: 1 });
    hazards.hasOpen.mockResolvedValue(false);
    hazards.forPermit.mockResolvedValue([]);
  });
  it('locks user then basic data before creating', async () => {
    await service.create(1, input);
    expect(users.lockUsers.mock.invocationCallOrder[0]).toBeLessThan(
      types.lockById.mock.invocationCallOrder[0],
    );
    expect(types.lockById.mock.invocationCallOrder[0]).toBeLessThan(
      locations.lockById.mock.invocationCallOrder[0],
    );
    expect(repo.create).toHaveBeenCalledWith(1, input, connection);
  });
  it.each([null, { status: 0 }, { status: 1, roleCode: 'APPROVER' }])(
    'rejects latest actor %j',
    async (actor) => {
      users.findById.mockResolvedValue(actor);
      await expect(service.create(1, input)).rejects.toThrow();
      expect(repo.create).not.toHaveBeenCalled();
    },
  );
  it('rejects disabled basic data only for new applications', async () => {
    types.lockById.mockResolvedValue({ status: 0 });
    await expect(service.create(1, input)).rejects.toThrow();
    permit.status = 'RETURNED';
    await service.resubmit(1, 2);
    expect(repo.status).toHaveBeenCalledWith(2, 'PENDING', connection);
  });
  it.each(['2000-01-01T00:00:00Z', '2098-01-01T00:00:00Z'])(
    'rejects invalid end %s',
    async (end) => {
      await expect(
        service.create(1, { ...input, plannedEndAt: end }),
      ).rejects.toThrow();
    },
  );
  it('checks ownership before action state', async () => {
    permit.applicantId = 8;
    await expect(service.withdraw(1, 2)).rejects.toMatchObject({ status: 404 });
  });
  it('allows editing with open hazards, not resubmission', async () => {
    permit.status = 'RETURNED';
    hazards.hasOpen.mockResolvedValue(true);
    await service.edit(1, 2, { title: '修改' });
    expect(hazards.hasOpen).not.toHaveBeenCalled();
    await expect(service.resubmit(1, 2)).rejects.toMatchObject({
      response: { code: 'OPEN_HAZARDS' },
    });
  });
  it('validates merged edit times', async () => {
    permit.status = 'RETURNED';
    await expect(
      service.edit(1, 2, { plannedStartAt: '2099-02-01T00:00:00Z' }),
    ).rejects.toThrow();
    expect(repo.edit).not.toHaveBeenCalled();
  });
  it('rejects empty edit', async () => {
    await expect(service.edit(1, 2, {})).rejects.toThrow();
  });
  it.each(['APPROVED', 'CANCELLED', 'IN_PROGRESS'] as const)(
    'rejects edit and withdraw from %s',
    async (status) => {
      permit.status = status;
      await expect(service.edit(1, 2, { title: '修改' })).rejects.toThrow();
      await expect(service.withdraw(1, 2)).rejects.toThrow();
    },
  );
  it.each(['PENDING', 'RETURNED', 'WITHDRAWN', 'APPROVED'] as const)(
    'cancels %s without touching hazards',
    async (status) => {
      permit.status = status;
      await service.cancel(1, 2);
      expect(repo.status).toHaveBeenCalledWith(2, 'CANCELLED', connection);
      expect(hazards.hasOpen).not.toHaveBeenCalled();
    },
  );
  it('rejects cancelling started work', async () => {
    permit.status = 'IN_PROGRESS';
    await expect(service.cancel(1, 2)).rejects.toThrow();
  });
  it('approval requires unexpired permit and closed hazards', async () => {
    users.findById.mockResolvedValue({ ...worker, roleCode: 'APPROVER' });
    hazards.hasOpen.mockResolvedValue(true);
    await expect(
      service.approve(1, 2, { result: 'APPROVED', opinion: '意见' }),
    ).rejects.toMatchObject({ response: { code: 'OPEN_HAZARDS' } });
    permit.plannedEndAt = '2000-01-01T00:00:00Z';
    await expect(
      service.approve(1, 2, { result: 'APPROVED', opinion: '意见' }),
    ).rejects.toMatchObject({ response: { code: 'PERMIT_EXPIRED' } });
    expect(repo.approve).not.toHaveBeenCalled();
  });
  it('returns expired applications and writes hazards with server context', async () => {
    users.findById.mockResolvedValue({ ...worker, roleCode: 'APPROVER' });
    permit.plannedEndAt = '2000-01-01T00:00:00Z';
    const hazard = {
      title: '隐患',
      description: '描述',
      severity: 'MAJOR' as const,
    };
    await service.approve(1, 2, {
      result: 'RETURNED',
      opinion: '退回',
      hazards: [hazard],
    });
    expect(hazards.createApproval).toHaveBeenCalledWith(
      2,
      1,
      1,
      hazard,
      connection,
    );
    expect(repo.approve.mock.invocationCallOrder[0]).toBeLessThan(
      hazards.createApproval.mock.invocationCallOrder[0],
    );
    expect(repo.status).toHaveBeenCalledWith(2, 'RETURNED', connection);
  });
  it('does not advance when hazard insert fails', async () => {
    users.findById.mockResolvedValue({ ...worker, roleCode: 'APPROVER' });
    hazards.createApproval.mockRejectedValue(new Error('insert failed'));
    await expect(
      service.approve(1, 2, {
        result: 'RETURNED',
        opinion: '退回',
        hazards: [{ title: '隐患', description: '描述', severity: 'GENERAL' }],
      }),
    ).rejects.toThrow('insert failed');
    expect(repo.status).not.toHaveBeenCalled();
  });
  it('rejects approval with hazards and repeated approval', async () => {
    await expect(
      service.approve(1, 2, {
        result: 'APPROVED',
        opinion: '意见',
        hazards: [{ title: '隐患', description: '描述', severity: 'GENERAL' }],
      }),
    ).rejects.toThrow();
    users.findById.mockResolvedValue({ ...worker, roleCode: 'APPROVER' });
    permit.status = 'APPROVED';
    await expect(
      service.approve(1, 2, { result: 'APPROVED', opinion: '意见' }),
    ).rejects.toThrow();
  });
  it('limits historical approval detail to own records', async () => {
    permit.status = 'APPROVED';
    repo.hasApproval.mockResolvedValue(true);
    await service.detail({ ...worker, roleCode: 'APPROVER' }, 2);
    expect(repo.approvals).toHaveBeenCalledWith(2, 1, undefined);
    repo.hasApproval.mockResolvedValue(false);
    await expect(
      service.detail({ ...worker, roleCode: 'APPROVER' }, 2),
    ).rejects.toMatchObject({ status: 404 });
  });
});
