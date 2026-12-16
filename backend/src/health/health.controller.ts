import { Controller, Get } from '@nestjs/common';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  // 查询应用与数据库健康状态
  @Get()
  check() {
    return this.healthService.check();
  }
}
