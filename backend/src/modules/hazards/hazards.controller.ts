import {
  BadRequestException,
  Body,
  Get,
  HttpCode,
  Param,
  Query,
  Controller,
  Post,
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
import { HazardsService } from './hazards.service';
import {
  SubmitRectificationDto,
  SubmitReinspectionDto,
  AssignHazardDto,
  AssigneeQuery,
  HazardIdParams,
  HazardQuery,
  CreateHazardDto,
} from './dto/hazards.dto';

@Controller('hazards')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseFilters(ApiExceptionFilter)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: () => new BadRequestException('请求参数不合法'),
  }),
)
@Roles('SAFETY_MANAGER')
export class HazardsController {
  constructor(private readonly service: HazardsService) {}

  // 分页查询当前用户权限范围内的隐患
  @Get()
  @Roles('WORKER', 'APPROVER', 'SAFETY_MANAGER')
  async list(@Req() req: AuthenticatedRequest, @Query() query: HazardQuery) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.list(req.user, query),
    };
  }

  // 查询可供分配的启用作业人员
  @Get('assignees')
  async assignees(@Query() query: AssigneeQuery) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.assignees(query),
    };
  }

  // 查询隐患详情及授权范围内的整改复查历史
  @Get(':id')
  @Roles('WORKER', 'APPROVER', 'SAFETY_MANAGER')
  async detail(
    @Req() req: AuthenticatedRequest,
    @Param() params: HazardIdParams,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.detail(req.user, params.id),
    };
  }

  // 为待分配隐患首次指定整改责任人
  @Post(':id/assign')
  @HttpCode(200)
  async assign(
    @Req() req: AuthenticatedRequest,
    @Param() params: HazardIdParams,
    @Body() dto: AssignHazardDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.assign(req.user.id, params.id, dto.assigneeId),
    };
  }

  // 为待整改隐患重新指定整改责任人
  @Post(':id/reassign')
  @HttpCode(200)
  async reassign(
    @Req() req: AuthenticatedRequest,
    @Param() params: HazardIdParams,
    @Body() dto: AssignHazardDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.assign(
        req.user.id,
        params.id,
        dto.assigneeId,
        true,
      ),
    };
  }

  // 当前整改责任人提交隐患整改结果
  @Post(':id/rectifications')
  @Roles('WORKER')
  async rectify(
    @Req() req: AuthenticatedRequest,
    @Param() params: HazardIdParams,
    @Body() dto: SubmitRectificationDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.rectify(req.user, params.id, dto),
    };
  }

  // 安全管理员提交本轮整改的复查结果
  @Post(':id/reinspections')
  async reinspect(
    @Req() req: AuthenticatedRequest,
    @Param() params: HazardIdParams,
    @Body() dto: SubmitReinspectionDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.reinspect(req.user.id, params.id, dto),
    };
  }

  // 登记作业巡查隐患并按需暂停作业
  @Post() async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateHazardDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.create(req.user.id, dto),
    };
  }
}
