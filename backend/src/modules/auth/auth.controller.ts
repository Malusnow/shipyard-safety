import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { LoginExceptionFilter } from './login-exception.filter';
import { LoginRateLimitGuard } from './login-rate-limit.guard';

@Controller('auth')
@UseFilters(LoginExceptionFilter)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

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
