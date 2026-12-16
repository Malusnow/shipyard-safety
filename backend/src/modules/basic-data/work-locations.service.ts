import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { PoolConnection } from 'mysql2/promise';
import { DatabaseService } from '../../database/database.service';
import { WorkLocationsRepository } from './work-locations.repository';
import {
  CreateWorkLocationsDto,
  UpdateWorkLocationsDto,
  ListWorkLocationsQuery,
} from './dto/work-locations.dto';

@Injectable()
export class WorkLocationsService {
  constructor(
    private readonly repository: WorkLocationsRepository,
    private readonly database: DatabaseService,
  ) {}

  // 查询作业地点列表与启用选项
  list(query: ListWorkLocationsQuery) {
    return this.repository.list(query);
  }

  options() {
    return this.repository.options();
  }

  // 锁定操作者并复核安全管理员权限
  private async authorizeWrite(actorId: number, connection: PoolConnection) {
    const actor = await this.repository.lockActor(actorId, connection);
    if (!actor || actor.status !== 1)
      throw new UnauthorizedException('用户不存在或账号已停用');
    if (actor.role_code !== 'SAFETY_MANAGER')
      throw new ForbiddenException('无权访问该接口');
  }

  // 读取作业地点并校验存在性
  private async requireItem(
    id: number,
    connection: PoolConnection,
    lock = false,
  ) {
    const item = await this.repository.findById(id, connection, lock);
    if (!item) throw new NotFoundException('作业地点不存在');
    return item;
  }

  // 新增、修改与删除作业地点
  create(actorId: number, dto: CreateWorkLocationsDto) {
    return this.database.transaction(async (connection) => {
      await this.authorizeWrite(actorId, connection);
      const id = await this.repository.create(dto, connection);
      return this.requireItem(id, connection);
    });
  }

  update(actorId: number, id: number, dto: UpdateWorkLocationsDto) {
    if (
      dto.name === undefined &&
      dto.description === undefined &&
      dto.status === undefined
    )
      throw new BadRequestException('至少提供一个可修改字段');
    return this.database.transaction(async (connection) => {
      await this.authorizeWrite(actorId, connection);
      await this.requireItem(id, connection, true);
      await this.repository.update(id, dto, connection);
      return this.requireItem(id, connection);
    });
  }

  async delete(actorId: number, id: number) {
    await this.database.transaction(async (connection) => {
      await this.authorizeWrite(actorId, connection);
      await this.requireItem(id, connection, true);
      await this.repository.delete(id, connection);
    });
    return null;
  }
}
