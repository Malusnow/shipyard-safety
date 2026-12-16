import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { AuthRepository } from './auth.repository';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly jwt: JwtService,
  ) {}

  // 读取并校验当前用户身份
  async getCurrentUser(id: number) {
    const user = await this.repository.findById(id);
    if (!user || user.status !== 1) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: '用户不存在或账号已停用',
        data: null,
      });
    }
    return user;
  }

  // 校验登录凭据并签发访问令牌
  async login(dto: LoginDto) {
    const account = await this.repository.findByEmployeeNo(dto.employeeNo);
    if (
      !account ||
      account.user.status !== 1 ||
      !(await compare(dto.password, account.passwordHash))
    ) {
      throw new UnauthorizedException('工号或密码错误，或账号已停用');
    }

    const accessToken = await this.jwt.signAsync({ sub: account.user.id });
    return { accessToken, expiresIn: 3600, user: account.user };
  }
}
