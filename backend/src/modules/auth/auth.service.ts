import { DatabaseService } from '../../database/database.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { AuthRepository } from './auth.repository';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly jwt: JwtService,
    private readonly database: DatabaseService,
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

  // 锁定当前账号并验证原密码后修改个人密码
  async changePassword(id: number, dto: ChangePasswordDto): Promise<void> {
    await this.database.transaction(async (connection) => {
      const account = await this.repository.lockAccount(id, connection);
      if (!account || account.status !== 1)
        throw new UnauthorizedException('用户不存在或账号已停用');
      if (!(await compare(dto.oldPassword, account.password_hash)))
        throw new BadRequestException({
          code: 'OLD_PASSWORD_INCORRECT',
          message: '当前密码错误',
          data: null,
        });
      if (dto.newPassword === dto.oldPassword)
        throw new BadRequestException({
          code: 'PASSWORD_UNCHANGED',
          message: '新密码不能与当前密码相同',
          data: null,
        });
      const passwordHash = await hash(dto.newPassword, 12);
      await this.repository.updatePassword(id, passwordHash, connection);
    });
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
