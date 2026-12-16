import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  IsIn,
} from 'class-validator';

export class CreateHazardDto {
  @IsInt() @Min(1) @Max(2147483647) permitId!: number;
  @IsString() @Matches(/\S/u) @MaxLength(100) title!: string;
  @IsString() @Matches(/\S/u) @MaxLength(10000) description!: string;
  @IsIn(['GENERAL', 'MAJOR']) severity!: 'GENERAL' | 'MAJOR';
  @ValidateIf((_: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  suspendPermit?: boolean;
  @ValidateIf(
    (dto: CreateHazardDto, value: unknown) =>
      dto.suspendPermit === true || value !== undefined,
  )
  @IsString()
  @Matches(/\S/u)
  @MaxLength(10000)
  reason?: string;
}

function queryInteger({ value }: { value: unknown }): unknown {
  return typeof value === 'string' && /^\d+$/.test(value)
    ? Number(value)
    : value;
}

export class HazardIdParams {
  @Transform(queryInteger) @IsInt() @Min(1) @Max(2147483647) id!: number;
}

export class AssigneeQuery {
  @Transform(queryInteger) @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER) page =
    1;
  @Transform(queryInteger) @IsInt() @Min(1) @Max(100) pageSize = 20;
  @ValidateIf((_: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Matches(/\S/u)
  @MaxLength(100)
  keyword?: string;
}

export class HazardQuery extends AssigneeQuery {
  @ValidateIf((_: unknown, value: unknown) => value !== undefined)
  @IsIn([
    'UNASSIGNED',
    'PENDING_RECTIFICATION',
    'PENDING_REINSPECTION',
    'CLOSED',
  ])
  status?:
    'UNASSIGNED' | 'PENDING_RECTIFICATION' | 'PENDING_REINSPECTION' | 'CLOSED';
  @ValidateIf((_: unknown, value: unknown) => value !== undefined)
  @IsIn(['GENERAL', 'MAJOR'])
  severity?: 'GENERAL' | 'MAJOR';
  @ValidateIf((_: unknown, value: unknown) => value !== undefined)
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  permitId?: number;
  @ValidateIf((_: unknown, value: unknown) => value !== undefined)
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  locationId?: number;
  @ValidateIf((_: unknown, value: unknown) => value !== undefined)
  @IsIn(['assigned', 'history'])
  scope?: 'assigned' | 'history';
}

export class AssignHazardDto {
  @IsInt() @Min(1) @Max(2147483647) assigneeId!: number;
}

export class SubmitRectificationDto {
  @IsString() @Matches(/\S/u) @MaxLength(10000) content!: string;
}

export class SubmitReinspectionDto {
  @IsInt() @Min(1) @Max(2147483647) rectificationId!: number;
  @IsIn(['PASSED', 'FAILED']) result!: 'PASSED' | 'FAILED';
  @IsString() @Matches(/\S/u) @MaxLength(10000) opinion!: string;
}
