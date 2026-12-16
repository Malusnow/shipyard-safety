import { DashboardService } from './dashboard.service';
import { DashboardRepository } from './dashboard.repository';
import type { CurrentUser, RoleCode } from '../auth/auth.types';

describe('DashboardService', () => {
  it.each([
    ['WORKER', ['workerPermits', 'workerHazards']],
    ['APPROVER', ['pendingPermits', 'approvals']],
    ['SAFETY_MANAGER', ['safetyPermits', 'safetyHazards']],
    ['ADMIN', ['users']],
  ] as [RoleCode, (keyof DashboardRepository)[]][])(
    'only queries %s scope',
    async (roleCode, methods) => {
      const repository = {
        workerPermits: jest.fn().mockResolvedValue({}),
        workerHazards: jest.fn().mockResolvedValue({}),
        pendingPermits: jest.fn().mockResolvedValue({}),
        approvals: jest.fn().mockResolvedValue({}),
        safetyPermits: jest.fn().mockResolvedValue({}),
        safetyHazards: jest.fn().mockResolvedValue({}),
        users: jest.fn().mockResolvedValue({}),
      };
      const service = new DashboardService(
        repository as unknown as DashboardRepository,
      );
      expect(
        await service.overview({ id: 42, roleCode } as CurrentUser),
      ).toEqual({ roleCode, counts: {} });
      for (const key of Object.keys(
        repository,
      ) as (keyof typeof repository)[]) {
        expect(repository[key]).toHaveBeenCalledTimes(
          methods.includes(key) ? 1 : 0,
        );
      }
      if (roleCode === 'WORKER') {
        expect(repository.workerPermits).toHaveBeenCalledWith(42);
        expect(repository.workerHazards).toHaveBeenCalledWith(42);
      }
      if (roleCode === 'APPROVER')
        expect(repository.approvals).toHaveBeenCalledWith(42);
    },
  );
});
