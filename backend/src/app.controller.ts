import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // 返回应用欢迎信息
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
