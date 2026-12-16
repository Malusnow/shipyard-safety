import { ApiExceptionFilter } from '../../common/filters/api-exception.filter';
import { ChangePasswordDto } from './dto/change-password.dto';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Patch,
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

  // 修改当前登录用户的个人密码
  @Patch('password')
  @UseGuards(JwtAuthGuard)
  @UseFilters(ApiExceptionFilter)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: () => new BadRequestException('请求参数不合法'),
    }),
  )
  async changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() dto: ChangePasswordDto,
  ) {
    await this.auth.changePassword(request.user.id, dto);
    return { code: 'OK', message: '成功', data: null };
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
