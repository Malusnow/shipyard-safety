import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiExceptionFilter } from '../../common/filters/api-exception.filter';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { StatisticsQuery } from './dto/statistics.dto';
import { StatisticsService } from './statistics.service';

@Controller('statistics')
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
export class StatisticsController {
  constructor(private readonly service: StatisticsService) {}

  // 查询指定日期范围内的趋势、分布及当前闭环效率。
  @Get('overview')
  async overview(@Query() query: StatisticsQuery) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.service.overview(query),
    };
  }
}
