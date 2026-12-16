import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type {
  AuthenticatedRequest,
  RoleCode,
} from '../../modules/auth/auth.types';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  // 按接口角色声明校验当前用户权限。
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: '请先登录',
        data: null,
      });
    }
    const roles = this.reflector.getAllAndOverride<RoleCode[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles?.length && !roles.includes(user.roleCode)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: '无权访问该接口',
        data: null,
      });
    }
    return true;
  }
}
