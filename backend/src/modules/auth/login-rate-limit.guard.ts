import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class LoginRateLimitGuard implements CanActivate {
  private readonly attempts = new Map<
    string,
    { count: number; expiresAt: number }
  >();

  // 按来源 IP 限制一分钟内的登录请求次数。
  canActivate(context: ExecutionContext): boolean {
    const now = Date.now();
    for (const [ip, attempt] of this.attempts) {
      if (attempt.expiresAt <= now) this.attempts.delete(ip);
    }

    const request = context.switchToHttp().getRequest<Request>();
    const ip = request.ip!;
    let attempt = this.attempts.get(ip);
    if (!attempt) {
      attempt = { count: 0, expiresAt: now + 60_000 };
      this.attempts.set(ip, attempt);
    }
    if (attempt.count >= 10) {
      throw new HttpException('登录请求过于频繁，请稍后重试', 429);
    }
    attempt.count++;
    return true;
  }
}
