import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateBy,
  ValidateIf,
} from 'class-validator';

function queryInteger({ value }: { value: unknown }): unknown {
  return typeof value === 'string' && /^\d+$/.test(value)
    ? Number(value)
    : value;
}

export class UserIdParams {
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id!: number;
}

export class ListUsersQuery {
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  page = 1;

  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @Matches(/\S/u)
  @MaxLength(50)
  keyword?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  roleId?: number;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(queryInteger)
  @IsIn([0, 1])
  status?: number;
}

export class CreateUserDto {
  @IsString()
  @Matches(/\S/u)
  @MaxLength(32)
  employeeNo!: string;

  @IsString()
  @Matches(/\S/u)
  @MaxLength(50)
  realName!: string;

  @IsInt()
  @Min(1)
  @Max(2147483647)
  roleId!: number;

  @IsString()
  @Matches(/\S/u)
  @MinLength(8)
  @ValidateBy({
    name: 'passwordByteLength',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= 72,
    },
  })
  password!: string;
}

export class UpdateUserDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @Matches(/\S/u)
  @MaxLength(50)
  realName?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  roleId?: number;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn([0, 1])
  status?: number;
}

export class ResetPasswordDto {
  @IsString()
  @Matches(/\S/u)
  @MinLength(8)
  @ValidateBy({
    name: 'passwordByteLength',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= 72,
    },
  })
  newPassword!: string;
}
