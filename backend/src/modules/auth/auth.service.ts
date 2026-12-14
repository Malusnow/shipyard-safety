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
