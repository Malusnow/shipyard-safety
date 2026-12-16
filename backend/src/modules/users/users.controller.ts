import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiExceptionFilter } from '../../common/filters/api-exception.filter';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import type { AuthenticatedRequest } from '../auth/auth.types';
import {
  CreateUserDto,
  ListUsersQuery,
  ResetPasswordDto,
  UpdateUserDto,
  UserIdParams,
} from './dto/users.dto';
import { UsersService } from './users.service';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@UseFilters(ApiExceptionFilter)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: () => new BadRequestException('请求参数不合法'),
  }),
)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // 查询用户列表与固定角色
  @Get('users')
  async list(@Query() query: ListUsersQuery) {
    return { code: 'OK', message: '成功', data: await this.users.list(query) };
  }

  @Get('roles')
  async roles() {
    return { code: 'OK', message: '成功', data: await this.users.roles() };
  }

  // 创建和维护用户账号
  @Post('users')
  async create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateUserDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.users.create(request.user.id, dto),
    };
  }

  @Patch('users/:id')
  async update(
    @Req() request: AuthenticatedRequest,
    @Param() params: UserIdParams,
    @Body() dto: UpdateUserDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.users.update(request.user.id, params.id, dto),
    };
  }

  // 重置用户密码
  @Patch('users/:id/password')
  async resetPassword(
    @Req() request: AuthenticatedRequest,
    @Param() params: UserIdParams,
    @Body() dto: ResetPasswordDto,
  ) {
    return {
      code: 'OK',
      message: '成功',
      data: await this.users.resetPassword(
        request.user.id,
        params.id,
        dto.newPassword,
      ),
    };
  }
}
