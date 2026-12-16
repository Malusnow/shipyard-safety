import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiExceptionFilter } from '../../common/filters/api-exception.filter';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import type { AuthenticatedRequest } from '../auth/auth.types';
import {
  CreateWorkLocationsDto,
  UpdateWorkLocationsDto,
  ListWorkLocationsQuery,
  WorkLocationsIdParams,
} from './dto/work-locations.dto';
import { WorkLocationsService } from './work-locations.service';

@Controller('work-locations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SAFETY_MANAGER')
@UseFilters(ApiExceptionFilter)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: () => new BadRequestException('请求参数不合法'),
  }),
)
export class WorkLocationsController {
  constructor(private readonly service: WorkLocationsService) {}

  // 查询启用作业地点选项及管理列表
  @Get('options')
  @Roles('WORKER', 'APPROVER', 'SAFETY_MANAGER')
  async options() {
    return { code: 'OK', message: '成功', data: await this.service.options() };
  }

  @Get()
  async list(@Query() query: ListWorkLocationsQuery) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.list(query),
    };
  }

  // 新增、修改与删除作业地点
  @Post()
  async create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateWorkLocationsDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.create(request.user.id, dto),
    };
  }

  @Patch(':id')
  async update(
    @Req() request: AuthenticatedRequest,
    @Param() params: WorkLocationsIdParams,
    @Body() dto: UpdateWorkLocationsDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.update(request.user.id, params.id, dto),
    };
  }

  @Delete(':id')
  async delete(
    @Req() request: AuthenticatedRequest,
    @Param() params: WorkLocationsIdParams,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.delete(request.user.id, params.id),
    };
  }
}
