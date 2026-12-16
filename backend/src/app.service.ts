import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  // 提供应用欢迎信息
  getHello(): string {
    return 'Hello World!';
  }
}
