import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiExceptionFilter } from '../../common/filters/api-exception.filter';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('WORKER', 'APPROVER', 'SAFETY_MANAGER', 'ADMIN')
@UseFilters(ApiExceptionFilter)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  // 根据当前鉴权身份查询工作台概览，不接受客户端指定统计范围。
  @Get('overview')
  async overview(
    @Req() request: AuthenticatedRequest,
    @Query() query: Record<string, unknown>,
  ) {
    if (Object.keys(query).length)
      throw new BadRequestException('请求参数不合法');
    return {
      code: 'OK',
      message: '成功',
      data: await this.dashboard.overview(request.user),
    };
  }
}
