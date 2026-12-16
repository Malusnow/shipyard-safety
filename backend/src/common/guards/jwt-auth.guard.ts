import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../../modules/auth/auth.service';
import type { AuthenticatedRequest } from '../../modules/auth/auth.types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
  ) {}

  // 校验访问凭据并加载当前用户身份。
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const match = /^Bearer ([^\s]+)$/i.exec(
      request.headers.authorization ?? '',
    );
    let sub: unknown;
    if (match) {
      try {
        const payload = await this.jwt.verifyAsync<{ sub: unknown }>(match[1]);
        sub = payload.sub;
      } catch {
        throw new UnauthorizedException({
          code: 'UNAUTHORIZED',
          message: '登录凭据无效或已过期',
          data: null,
        });
      }
    }
    if (typeof sub !== 'number' || !Number.isSafeInteger(sub) || sub <= 0) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: '登录凭据无效或已过期',
        data: null,
      });
    }

    request.user = await this.auth.getCurrentUser(sub);
    return true;
  }
}
