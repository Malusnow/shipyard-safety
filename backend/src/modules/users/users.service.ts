import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { hash } from 'bcryptjs';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import type { CurrentUser } from '../auth/auth.types';
import { UsersRepository } from './users.repository';
import { CreateUserDto, ListUsersQuery, UpdateUserDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly database: DatabaseService,
  ) {}

  // 查询用户列表与固定角色
  list(query: ListUsersQuery) {
    return this.repository.list(query);
  }

  roles() {
    return this.repository.roles();
  }

  // 锁定用户并复核管理员写入权限
  private async lockAndAuthorizeWrite(
    actorId: number,
    targetId: number | undefined,
    connection: PoolConnection,
  ) {
    await this.repository.lockAdminRole(connection);
    await this.repository.lockUsers(
      targetId === undefined ? [actorId] : [actorId, targetId],
      connection,
    );
    const actor = await this.repository.findById(actorId, connection);
    if (!actor || actor.status !== 1)
      throw new UnauthorizedException('用户不存在或账号已停用');
    if (actor.roleCode !== 'ADMIN')
      throw new ForbiddenException('无权访问该接口');
  }

  // 校验角色与用户是否存在
  private async requireRole(id: number, connection: PoolConnection) {
    const role = await this.repository.role(id, connection);
    if (!role) throw new BadRequestException('角色不存在');
    return role;
  }

  private async requireUser(id: number, connection: PoolConnection) {
    const user = await this.repository.findById(id, connection);
    if (!user) throw new NotFoundException('用户不存在');
    return user;
  }

  // 校验自身保护及未完成任务约束
  private async validateUserUpdate(
    actorId: number,
    user: CurrentUser,
    dto: UpdateUserDto,
    connection: PoolConnection,
  ): Promise<void> {
    const changingRole = dto.roleId !== undefined && dto.roleId !== user.roleId;
    if (actorId === user.id && (changingRole || dto.status === 0))
      throw new ConflictException('不能停用自己或改变自身角色');

    if (
      user.roleCode === 'WORKER' &&
      (changingRole || dto.status === 0) &&
      (await this.repository.hasUnfinishedWork(user.id, connection))
    ) {
      throw new ConflictException({
        code: 'IN_USE',
        message: '用户存在未完成作业或责任任务',
        data: null,
      });
    }
  }

  // 创建和维护用户账号
  async create(actorId: number, dto: CreateUserDto) {
    const passwordHash = await hash(dto.password, 12);
    return this.database.transaction(async (connection) => {
      await this.lockAndAuthorizeWrite(actorId, undefined, connection);
      await this.requireRole(dto.roleId, connection);
      const id = await this.repository.create(dto, passwordHash, connection);
      return this.requireUser(id, connection);
    });
  }

  async update(actorId: number, id: number, dto: UpdateUserDto) {
    if (
      dto.realName === undefined &&
      dto.roleId === undefined &&
      dto.status === undefined
    )
      throw new BadRequestException('至少提供一个可修改字段');
    return this.database.transaction(async (connection) => {
      await this.lockAndAuthorizeWrite(actorId, id, connection);
      const user = await this.requireUser(id, connection);
      if (dto.roleId !== undefined)
        await this.requireRole(dto.roleId, connection);
      await this.validateUserUpdate(actorId, user, dto, connection);
      await this.repository.update(id, dto, connection);
      return this.requireUser(id, connection);
    });
  }

  // 重置用户密码
  async resetPassword(actorId: number, id: number, newPassword: string) {
    const passwordHash = await hash(newPassword, 12);
    await this.database.transaction(async (connection) => {
      await this.lockAndAuthorizeWrite(actorId, id, connection);
      await this.requireUser(id, connection);
      await this.repository.resetPassword(id, passwordHash, connection);
    });
    return null;
  }
}
