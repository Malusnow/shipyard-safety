import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class LoginExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(LoginExceptionFilter.name);

  // 转换登录异常并输出统一错误响应。
  catch(exception: unknown, host: ArgumentsHost): void {
    const status =
      exception instanceof HttpException ? exception.getStatus() : 500;
    const code =
      {
        400: 'VALIDATION_ERROR',
        401: 'UNAUTHORIZED',
        429: 'TOO_MANY_REQUESTS',
      }[status] ?? 'INTERNAL_ERROR';
    if (status >= 500) this.logger.error('登录接口发生服务端异常');

    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({
        code,
        message:
          status >= 500 ? '服务端异常' : (exception as HttpException).message,
        data: null,
      });
  }
}
