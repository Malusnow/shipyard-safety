import { Injectable } from '@nestjs/common';
import type { CurrentUser } from '../auth/auth.types';
import { DashboardRepository } from './dashboard.repository';
import type { DashboardOverview } from './dashboard.types';

@Injectable()
export class DashboardService {
  constructor(private readonly repository: DashboardRepository) {}

  // 按当前角色组织授权范围内的概览指标。
  async overview(user: CurrentUser): Promise<DashboardOverview> {
    switch (user.roleCode) {
      case 'WORKER':
        return {
          roleCode: user.roleCode,
          counts: {
            ...(await this.repository.workerPermits(user.id)),
            ...(await this.repository.workerHazards(user.id)),
          },
        };
      case 'APPROVER':
        return {
          roleCode: user.roleCode,
          counts: {
            ...(await this.repository.pendingPermits()),
            ...(await this.repository.approvals(user.id)),
          },
        };
      case 'SAFETY_MANAGER':
        return {
          roleCode: user.roleCode,
          counts: {
            ...(await this.repository.safetyPermits()),
            ...(await this.repository.safetyHazards()),
          },
        };
      case 'ADMIN':
        return {
          roleCode: user.roleCode,
          counts: await this.repository.users(),
        };
    }
  }
}
