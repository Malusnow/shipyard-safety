import {
  BadRequestException,
  Controller,
  Get,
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
import { PermitsService } from './permits.service';
import { ApprovalQuery } from './dto/permits.dto';

@Controller('approvals')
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
@Roles('APPROVER')
export class ApprovalsController {
  constructor(private readonly service: PermitsService) {}

  // 查询本人的审批历史
  @Get('mine') async mine(
    @Req() req: AuthenticatedRequest,
    @Query() query: ApprovalQuery,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.mine(req.user.id, query),
    };
  }
}
