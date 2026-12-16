import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

const HTTP_ERROR_CODES: Partial<Record<number, string>> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'INVALID_STATE',
};

type ApiError = { status: number; code: string; message: string };

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    this.sendResponse(this.convertException(exception), host);
  }

  private convertException(exception: unknown): ApiError {
    if (exception instanceof HttpException) {
      return this.convertHttpException(exception);
    }
    return this.convertDatabaseOrUnknownException(exception);
  }

  // 提取 HTTP 异常的业务错误码与消息。
  private convertHttpException(exception: HttpException): ApiError {
    const status = exception.getStatus();
    if (status >= 500) {
      return this.convertDatabaseOrUnknownException(exception, status);
    }

    const code = HTTP_ERROR_CODES[status] ?? 'INTERNAL_ERROR';
    const body = exception.getResponse();
    if (typeof body !== 'object') {
      return { status, code, message: exception.message };
    }
    return {
      status,
      code: 'code' in body && typeof body.code === 'string' ? body.code : code,
      message:
        'message' in body && typeof body.message === 'string'
          ? body.message
          : exception.message,
    };
  }

  // 转换数据库约束、并发冲突与未知异常。
  private convertDatabaseOrUnknownException(
    exception: unknown,
    status = 500,
  ): ApiError {
    if (
      typeof exception !== 'object' ||
      exception === null ||
      !('code' in exception)
    ) {
      return { status, code: 'INTERNAL_ERROR', message: '服务端异常' };
    }
    if (exception.code === 'ER_ROW_IS_REFERENCED_2') {
      return { status: 409, code: 'IN_USE', message: '记录已被引用，不能删除' };
    }
    if (exception.code === 'ER_DUP_ENTRY') {
      return { status: 409, code: 'DUPLICATE', message: '唯一字段值已存在' };
    }
    if (
      exception.code === 'ER_LOCK_DEADLOCK' ||
      exception.code === 'ER_LOCK_WAIT_TIMEOUT'
    ) {
      return {
        status: 409,
        code: 'CONFLICT',
        message: '操作发生并发冲突，请重试',
      };
    }
    return { status, code: 'INTERNAL_ERROR', message: '服务端异常' };
  }

  // 记录服务端异常并输出统一错误响应。
  private sendResponse(error: ApiError, host: ArgumentsHost): void {
    if (error.status >= 500) this.logger.error('API 请求发生服务端异常');
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(error.status)
      .json({ code: error.code, message: error.message, data: null });
  }
}
