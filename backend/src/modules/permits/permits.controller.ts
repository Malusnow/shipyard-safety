import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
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
import { PermitsService } from './permits.service';
import {
  ApprovePermitDto,
  CompletePermitDto,
  ControlPermitDto,
  CreatePermitDto,
  EditPermitDto,
  EmptyPermitActionDto,
  PermitIdParams,
  PermitQuery,
} from './dto/permits.dto';

@Controller('permits')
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
@Roles('WORKER', 'APPROVER', 'SAFETY_MANAGER')
export class PermitsController {
  constructor(private readonly service: PermitsService) {}

  // 查询授权范围内的申请列表与详情
  @Get() async list(
    @Req() req: AuthenticatedRequest,
    @Query() query: PermitQuery,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.list(req.user, query),
    };
  }

  @Get(':id') async detail(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.detail(req.user, params.id),
    };
  }

  // 创建和编辑作业申请
  @Post() @Roles('WORKER') async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreatePermitDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.create(req.user.id, dto),
    };
  }

  @Patch(':id') @Roles('WORKER') async edit(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: EditPermitDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.edit(req.user.id, params.id, dto),
    };
  }

  // 处理现场检查与审批
  @Post(':id/approve') @HttpCode(200) @Roles('APPROVER') async approve(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: ApprovePermitDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.approve(req.user.id, params.id, dto),
    };
  }

  // 开始作业与确认完成
  @Post(':id/start') @HttpCode(200) @Roles('WORKER') async start(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: EmptyPermitActionDto,
  ) {
    void dto;
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.execute(req.user.id, params.id, 'start'),
    };
  }

  @Post(':id/complete') @HttpCode(200) @Roles('WORKER') async complete(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: CompletePermitDto,
  ) {
    void dto;
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.execute(req.user.id, params.id, 'complete'),
    };
  }

  // 暂停、恢复与终止作业
  @Post(':id/suspend') @HttpCode(200) @Roles('SAFETY_MANAGER') async suspend(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: ControlPermitDto,
  ) {
    void dto;
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.execute(
        req.user.id,
        params.id,
        'suspend',
        dto.reason,
      ),
    };
  }

  @Post(':id/resume') @HttpCode(200) @Roles('SAFETY_MANAGER') async resume(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: ControlPermitDto,
  ) {
    void dto;
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.execute(
        req.user.id,
        params.id,
        'resume',
        dto.reason,
      ),
    };
  }

  @Post(':id/terminate')
  @HttpCode(200)
  @Roles('SAFETY_MANAGER')
  async terminate(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: ControlPermitDto,
  ) {
    void dto;
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.execute(
        req.user.id,
        params.id,
        'terminate',
        dto.reason,
      ),
    };
  }

  // 重新提交、撤回与取消申请
  @Post(':id/resubmit') @HttpCode(200) @Roles('WORKER') async resubmit(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: EmptyPermitActionDto,
  ) {
    void dto;
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.resubmit(req.user.id, params.id),
    };
  }

  @Post(':id/withdraw') @HttpCode(200) @Roles('WORKER') async withdraw(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: EmptyPermitActionDto,
  ) {
    void dto;
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.withdraw(req.user.id, params.id),
    };
  }

  @Post(':id/cancel') @HttpCode(200) @Roles('WORKER') async cancel(
    @Req() req: AuthenticatedRequest,
    @Param() params: PermitIdParams,
    @Body() dto: EmptyPermitActionDto,
  ) {
    void dto;
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.cancel(req.user.id, params.id),
    };
  }
}
