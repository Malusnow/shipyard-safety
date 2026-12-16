import {
  BadRequestException,
  Body,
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
import { CreateHazardDto } from './dto/hazards.dto';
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
