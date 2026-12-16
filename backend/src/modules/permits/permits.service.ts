import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import type { CurrentUser, RoleCode } from '../auth/auth.types';
import { UsersRepository } from '../users/users.repository';
import { WorkTypesRepository } from '../basic-data/work-types.repository';
import { WorkLocationsRepository } from '../basic-data/work-locations.repository';
import { HazardsRepository } from '../hazards/hazards.repository';
import { PermitsRepository } from './permits.repository';
import type {
  ApprovePermitDto,
  ApprovalQuery,
  CreatePermitDto,
  EditPermitDto,
  PermitQuery,
} from './dto/permits.dto';
import type { Permit } from './permits.types';

@Injectable()
export class PermitsService {
  constructor(
    private readonly repository: PermitsRepository,
    private readonly database: DatabaseService,
    private readonly users: UsersRepository,
    private readonly types: WorkTypesRepository,
    private readonly locations: WorkLocationsRepository,
    private readonly hazards: HazardsRepository,
  ) {}

  // 查询授权申请列表与本人审批历史
  list(user: CurrentUser, query: PermitQuery) {
    return this.repository.list(user, query);
  }

  mine(userId: number, query: ApprovalQuery) {
    return this.repository.mine(userId, query);
  }

  // 锁定操作者并复核写入权限
  private async authorizeWrite(
    id: number,
    role: RoleCode,
    connection: PoolConnection,
  ) {
    await this.users.lockUsers([id], connection);
    const actor = await this.users.findById(id, connection);
    if (!actor || actor.status !== 1)
      throw new UnauthorizedException('用户不存在或账号已停用');
    if (actor.roleCode !== role) throw new ForbiddenException('无权访问该接口');
    return actor;
  }

  // 读取申请并按需加锁
  private async requirePermit(id: number, connection?: PoolConnection) {
    const permit = connection
      ? await this.repository.lock(id, connection)
      : await this.repository.find(id);
    if (!permit) throw new NotFoundException('申请不存在');
    return permit;
  }

  // 校验申请归属与可操作状态
  private own(permit: Permit, userId: number) {
    if (permit.applicantId !== userId)
      throw new NotFoundException('申请不存在');
  }

  private state(permit: Permit, allowed: Permit['status'][]) {
    if (!allowed.includes(permit.status))
      throw new ConflictException('当前状态不允许该操作');
  }

  // 校验计划时间与许可是否过期
  private time(start: string, end: string) {
    const startDate = new Date(start),
      endDate = new Date(end);
    // MySQL DATETIME 不保存毫秒；按实际存储精度判断时间顺序。
    if (
      startDate.getUTCFullYear() < 1000 ||
      startDate.getUTCFullYear() > 9999 ||
      endDate.getUTCFullYear() > 9999 ||
      endDate.getUTCFullYear() < 1000 ||
      Math.floor(endDate.getTime() / 1000) <=
        Math.floor(startDate.getTime() / 1000)
    )
      throw new BadRequestException(
        '计划结束时间必须晚于开始时间，且在数据库支持的时间范围内',
      );
    this.notExpired(end);
  }

  private notExpired(end: string) {
    if (Date.now() >= Math.floor(new Date(end).getTime() / 1000) * 1000)
      throw new ConflictException({
        code: 'PERMIT_EXPIRED',
        message: '许可已过期',
        data: null,
      });
  }

  // 检查关联隐患是否全部关闭
  private async noOpen(id: number, connection: PoolConnection) {
    if (await this.hazards.hasOpen(id, connection))
      throw new ConflictException({
        code: 'OPEN_HAZARDS',
        message: '关联隐患尚未全部关闭',
        data: null,
      });
  }

  // 组织申请详情并限制历史访问范围
  private async detailData(
    permit: Permit,
    user: CurrentUser,
    connection?: PoolConnection,
  ) {
    const approverId =
      user.roleCode === 'APPROVER' && permit.status !== 'PENDING'
        ? user.id
        : undefined;
    const approvals = await this.repository.approvals(
      permit.id,
      approverId,
      connection,
    );
    const hazards = await this.hazards.forPermit(permit.id, connection);
    return { permit, approvals, hazards };
  }

  async detail(user: CurrentUser, id: number) {
    const permit = await this.requirePermit(id);
    if (user.roleCode === 'WORKER') this.own(permit, user.id);
    if (
      user.roleCode === 'APPROVER' &&
      permit.status !== 'PENDING' &&
      !(await this.repository.hasApproval(id, user.id))
    )
      throw new NotFoundException('申请不存在');
    return this.detailData(permit, user);
  }

  // 创建、编辑与重新提交申请
  create(userId: number, dto: CreatePermitDto) {
    return this.database.transaction(async (connection) => {
      await this.authorizeWrite(userId, 'WORKER', connection);
      const type = await this.types.lockById(dto.workTypeId, connection);
      const location = await this.locations.lockById(
        dto.locationId,
        connection,
      );
      if (!type || type.status !== 1 || !location || location.status !== 1)
        throw new BadRequestException('作业类别或地点不存在或已停用');
      this.time(dto.plannedStartAt, dto.plannedEndAt);
      const id = await this.repository.create(userId, dto, connection);
      return this.repository.find(id, connection);
    });
  }

  async edit(userId: number, id: number, dto: EditPermitDto) {
    if (Object.values(dto).every((value) => value === undefined))
      throw new BadRequestException('至少提供一个可修改字段');
    return this.database.transaction(async (connection) => {
      await this.authorizeWrite(userId, 'WORKER', connection);
      const permit = await this.requirePermit(id, connection);
      this.own(permit, userId);
      this.state(permit, ['RETURNED', 'WITHDRAWN']);
      this.time(
        dto.plannedStartAt ?? permit.plannedStartAt,
        dto.plannedEndAt ?? permit.plannedEndAt,
      );
      await this.repository.edit(id, dto, connection);
      return this.repository.find(id, connection);
    });
  }

  resubmit(userId: number, id: number) {
    return this.database.transaction(async (connection) => {
      await this.authorizeWrite(userId, 'WORKER', connection);
      const permit = await this.requirePermit(id, connection);
      this.own(permit, userId);
      this.state(permit, ['RETURNED', 'WITHDRAWN']);
      this.notExpired(permit.plannedEndAt);
      await this.noOpen(id, connection);
      await this.repository.status(id, 'PENDING', connection);
      return this.repository.find(id, connection);
    });
  }

  // 在同一事务内保存审批、隐患及申请状态
  async approve(userId: number, id: number, dto: ApprovePermitDto) {
    if (dto.result === 'APPROVED' && dto.hazards?.length)
      throw new BadRequestException('批准时不能登记隐患');
    return this.database.transaction(async (connection) => {
      const actor = await this.authorizeWrite(userId, 'APPROVER', connection);
      const permit = await this.requirePermit(id, connection);
      this.state(permit, ['PENDING']);
      if (dto.result === 'APPROVED') {
        this.notExpired(permit.plannedEndAt);
        await this.noOpen(id, connection);
      }
      await this.repository.approve(id, userId, dto, connection);
      for (const hazard of dto.hazards ?? [])
        await this.hazards.createApproval(
          id,
          permit.locationId,
          userId,
          hazard,
          connection,
        );
      await this.repository.status(id, dto.result, connection);
      const updated = await this.repository.find(id, connection);
      return this.detailData(updated!, actor, connection);
    });
  }

  // 校验当前时间是否处于许可窗口
  private window(permit: Permit, now: Date) {
    if (now.getTime() < Date.parse(permit.plannedStartAt))
      throw new ConflictException('尚未到许可开始时间');
    if (now.getTime() >= Date.parse(permit.plannedEndAt))
      throw new ConflictException({
        code: 'PERMIT_EXPIRED',
        message: '许可已过期',
        data: null,
      });
  }

  // 处理作业执行与监管动作
  execute(
    userId: number,
    id: number,
    action: 'start' | 'complete' | 'suspend' | 'resume' | 'terminate',
    reason?: string,
  ) {
    return this.database.transaction(async (connection) => {
      const worker = action === 'start' || action === 'complete';
      await this.authorizeWrite(
        userId,
        worker ? 'WORKER' : 'SAFETY_MANAGER',
        connection,
      );
      const permit = await this.requirePermit(id, connection);
      if (worker) this.own(permit, userId);
      const allowed: Record<typeof action, Permit['status'][]> = {
        start: ['APPROVED'],
        complete: ['IN_PROGRESS'],
        suspend: ['IN_PROGRESS'],
        resume: ['SUSPENDED'],
        terminate: ['IN_PROGRESS', 'SUSPENDED'],
      };
      this.state(permit, allowed[action]);
      if (action === 'start' || action === 'resume' || action === 'complete')
        await this.noOpen(id, connection);
      const now = new Date(Math.floor(Date.now() / 1000) * 1000);
      if (action === 'start' || action === 'resume') this.window(permit, now);
      if (action === 'start') await this.repository.start(id, now, connection);
      else if (action === 'complete')
        await this.repository.complete(id, now, connection);
      else
        await this.repository.control(
          id,
          action === 'suspend'
            ? 'SUSPENDED'
            : action === 'resume'
              ? 'IN_PROGRESS'
              : 'TERMINATED',
          userId,
          reason!,
          now,
          connection,
        );
      return this.repository.find(id, connection);
    });
  }

  // 撤回与取消未开始的申请
  withdraw(userId: number, id: number) {
    return this.change(userId, id, ['PENDING'], 'WITHDRAWN');
  }

  cancel(userId: number, id: number) {
    return this.change(
      userId,
      id,
      ['PENDING', 'RETURNED', 'WITHDRAWN', 'APPROVED'],
      'CANCELLED',
    );
  }

  // 在事务内执行撤回或取消状态变更
  private change(
    userId: number,
    id: number,
    allowed: Permit['status'][],
    target: Permit['status'],
  ) {
    return this.database.transaction(async (connection) => {
      await this.authorizeWrite(userId, 'WORKER', connection);
      const permit = await this.requirePermit(id, connection);
      this.own(permit, userId);
      this.state(permit, allowed);
      await this.repository.status(id, target, connection);
      return this.repository.find(id, connection);
    });
  }
}
