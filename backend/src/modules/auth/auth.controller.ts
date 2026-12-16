import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { LoginExceptionFilter } from './login-exception.filter';
import { LoginRateLimitGuard } from './login-rate-limit.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from './auth.types';

@Controller('auth')
@UseFilters(LoginExceptionFilter)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // 查询当前登录用户
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return { code: 'OK', message: '成功', data: request.user };
  }

  // 处理账号登录
  @Post('login')
  @HttpCode(200)
  @UseGuards(LoginRateLimitGuard)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: () => new BadRequestException('登录参数不合法'),
    }),
  )
  async login(@Body() dto: LoginDto) {
    return { code: 'OK', message: '成功', data: await this.auth.login(dto) };
  }
}
