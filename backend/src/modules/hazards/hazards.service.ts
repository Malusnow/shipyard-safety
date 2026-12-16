import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { UsersRepository } from '../users/users.repository';
import { PermitsRepository } from '../permits/permits.repository';
import { HazardsRepository } from './hazards.repository';
import type { CreateHazardDto } from './dto/hazards.dto';
@Injectable()
export class HazardsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly users: UsersRepository,
    private readonly permits: PermitsRepository,
    private readonly hazards: HazardsRepository,
  ) {}

  // 在同一事务内登记巡查隐患并处理人工暂停
  create(userId: number, dto: CreateHazardDto) {
    return this.database.transaction(async (connection) => {
      await this.users.lockUsers([userId], connection);
      const actor = await this.users.findById(userId, connection);
      if (!actor || actor.status !== 1)
        throw new UnauthorizedException('用户不存在或账号已停用');
      if (actor.roleCode !== 'SAFETY_MANAGER')
        throw new ForbiddenException('无权访问该接口');
      const permit = await this.permits.lock(dto.permitId, connection);
      if (!permit) throw new NotFoundException('申请不存在');
      if (!['IN_PROGRESS', 'SUSPENDED'].includes(permit.status))
        throw new ConflictException('当前状态不允许巡查登记');
      if (dto.suspendPermit && permit.status !== 'IN_PROGRESS')
        throw new ConflictException('当前状态不允许暂停');
      const id = await this.hazards.createPatrol(
        permit.id,
        permit.locationId,
        userId,
        dto,
        connection,
      );
      if (dto.suspendPermit)
        await this.permits.control(
          permit.id,
          'SUSPENDED',
          userId,
          dto.reason!,
          new Date(Math.floor(Date.now() / 1000) * 1000),
          connection,
        );
      return {
        hazard: (await this.hazards.find(id, connection))!,
        // 未暂停时返回锁定读结果，避免身份查询建立的旧快照覆盖最新状态。
        permit: dto.suspendPermit
          ? await this.permits.find(permit.id, connection)
          : permit,
      };
    });
  }
}
