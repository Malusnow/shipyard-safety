import {
  BadRequestException,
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
import type { CurrentUser } from '../auth/auth.types';
import type {
  AssigneeQuery,
  HazardQuery,
  SubmitRectificationDto,
  SubmitReinspectionDto,
} from './dto/hazards.dto';
import type { CreateHazardDto } from './dto/hazards.dto';

@Injectable()
export class HazardsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly users: UsersRepository,
    private readonly permits: PermitsRepository,
    private readonly hazards: HazardsRepository,
  ) {}

  // 校验任务查询范围并查询授权隐患列表
  list(user: CurrentUser, query: HazardQuery) {
    if (query.scope !== undefined && user.roleCode !== 'WORKER')
      throw new BadRequestException('scope 仅作业人员可用');
    return this.hazards.list(user, query);
  }

  // 查询可用的整改责任人选项
  assignees(query: AssigneeQuery) {
    return this.users.assignees(query);
  }

  // 组织隐患详情并限制历史整改与复查记录的可见范围
  async detail(user: CurrentUser, id: number) {
    const data = await this.hazards.accessible(user, id);
    if (!data) throw new NotFoundException('隐患不存在');
    const { hazard } = data;
    const historyOnly =
      user.roleCode === 'WORKER' &&
      data.applicantId !== user.id &&
      hazard.assigneeId !== user.id;
    const attempts = await this.hazards.attempts(
      id,
      historyOnly ? user.id : undefined,
    );
    return {
      hazard,
      attempts,
      permitContext: {
        id: hazard.permitId,
        title: hazard.permitTitle,
        locationName: hazard.locationName,
        status: data.permitStatus,
      },
    };
  }

  // 在同一事务内校验最新身份和隐患状态并完成首次或重新分配
  assign(actorId: number, id: number, assigneeId: number, reassign = false) {
    return this.database.transaction(async (connection) => {
      await this.users.lockUsers([actorId, assigneeId], connection);
      const actor = await this.users.findById(actorId, connection);
      if (!actor || actor.status !== 1)
        throw new UnauthorizedException('用户不存在或账号已停用');
      if (actor.roleCode !== 'SAFETY_MANAGER')
        throw new ForbiddenException('无权访问该接口');
      const assignee = await this.users.findById(assigneeId, connection);
      if (!assignee || assignee.status !== 1 || assignee.roleCode !== 'WORKER')
        throw new BadRequestException('整改责任人必须是启用的作业人员');
      const permitId = await this.hazards.permitId(id, connection);
      if (permitId === null) throw new NotFoundException('隐患不存在');
      await this.permits.lock(permitId, connection);
      const hazard = await this.hazards.lock(id, connection);
      if (!reassign && hazard.assignee_id !== null)
        throw new ConflictException('隐患已分配，请刷新');
      if (
        reassign
          ? hazard.status !== 'PENDING_RECTIFICATION' ||
            hazard.assignee_id === null
          : hazard.status !== 'UNASSIGNED'
      )
        throw new ConflictException('当前状态不允许该操作');
      if (!reassign || hazard.assignee_id !== assigneeId)
        await this.hazards.assign(id, assigneeId, actorId, connection);
      // 锁定读取用于响应，避免无更新的同责任人重分配返回旧快照。
      return this.hazards.current(id, connection);
    });
  }

  // 在同一事务内校验当前责任人与隐患状态并提交整改
  rectify(user: CurrentUser, id: number, dto: SubmitRectificationDto) {
    return this.database.transaction(async (connection) => {
      await this.users.lockUsers([user.id], connection);
      const actor = await this.users.findById(user.id, connection);
      if (!actor || actor.status !== 1)
        throw new UnauthorizedException('用户不存在或账号已停用');
      if (actor.roleCode !== 'WORKER')
        throw new ForbiddenException('无权访问该接口');
      const permitId = await this.hazards.permitId(id, connection);
      if (permitId === null) throw new NotFoundException('隐患不存在');
      const permit = await this.permits.lock(permitId, connection);
      const hazard = await this.hazards.lock(id, connection);
      if (hazard.assignee_id !== user.id) {
        // 沿用详情的数据范围；历史参与者和申请人可读，但不能代为整改。
        if (
          permit!.applicantId !== user.id &&
          !(await this.hazards.participated(id, user.id, connection))
        )
          throw new NotFoundException('隐患不存在');
        throw new ForbiddenException('仅当前整改责任人可提交整改');
      }
      if (hazard.status !== 'PENDING_RECTIFICATION')
        throw new ConflictException('当前状态不允许该操作');
      const rectification = await this.hazards.createRectification(
        id,
        user.id,
        dto.content,
        connection,
      );
      await this.hazards.updateClosure(id, 'PENDING_REINSPECTION', connection);
      return {
        hazard: await this.hazards.current(id, connection),
        rectification,
      };
    });
  }

  // 在同一事务内复查最新整改并关闭隐患或退回待整改
  reinspect(actorId: number, id: number, dto: SubmitReinspectionDto) {
    return this.database.transaction(async (connection) => {
      await this.users.lockUsers([actorId], connection);
      const actor = await this.users.findById(actorId, connection);
      if (!actor || actor.status !== 1)
        throw new UnauthorizedException('用户不存在或账号已停用');
      if (actor.roleCode !== 'SAFETY_MANAGER')
        throw new ForbiddenException('无权访问该接口');
      const permitId = await this.hazards.permitId(id, connection);
      if (permitId === null) throw new NotFoundException('隐患不存在');
      await this.permits.lock(permitId, connection);
      const hazard = await this.hazards.lock(id, connection);
      if (hazard.status !== 'PENDING_REINSPECTION')
        throw new ConflictException('当前状态不允许该操作');
      const latest = await this.hazards.latestRectification(id, connection);
      if (
        !latest ||
        latest.id !== dto.rectificationId ||
        latest.reinspection_id !== null
      )
        throw new ConflictException('整改记录已变化，请刷新');
      const reinspection = await this.hazards.createReinspection(
        actorId,
        dto,
        connection,
      );
      await this.hazards.updateClosure(
        id,
        dto.result === 'PASSED' ? 'CLOSED' : 'PENDING_RECTIFICATION',
        connection,
      );
      return {
        hazard: await this.hazards.current(id, connection),
        reinspection,
      };
    });
  }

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
