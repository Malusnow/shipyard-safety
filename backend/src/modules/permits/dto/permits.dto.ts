import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  Equals,
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const permitStatuses = [
  'PENDING',
  'RETURNED',
  'APPROVED',
  'IN_PROGRESS',
  'SUSPENDED',
  'COMPLETED',
  'WITHDRAWN',
  'CANCELLED',
  'TERMINATED',
] as const;

const integer = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;

const supplied = (_: unknown, value: unknown) => value !== undefined;

export class PermitIdParams {
  @Transform(integer) @IsInt() @Min(1) @Max(2147483647) id!: number;
}

export class ApprovalQuery {
  @Transform(integer) @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER) page = 1;
  @Transform(integer) @IsInt() @Min(1) @Max(100) pageSize = 20;
  @ValidateIf(supplied) @IsIn(['APPROVED', 'RETURNED']) result?:
    'APPROVED' | 'RETURNED';
}

export class PermitQuery {
  @Transform(integer) @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER) page = 1;
  @Transform(integer) @IsInt() @Min(1) @Max(100) pageSize = 20;
  @ValidateIf(supplied)
  @IsString()
  @Matches(/\S/u)
  @MaxLength(100)
  keyword?: string;
  @ValidateIf(supplied)
  @IsIn(permitStatuses)
  status?: (typeof permitStatuses)[number];
  @ValidateIf(supplied)
  @Transform(integer)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  workTypeId?: number;
  @ValidateIf(supplied)
  @Transform(integer)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  locationId?: number;
}

export class EditPermitDto {
  @ValidateIf(supplied)
  @IsString()
  @Matches(/\S/u)
  @MaxLength(100)
  title?: string;
  @ValidateIf(supplied)
  @IsString()
  @Matches(/\S/u)
  @MaxLength(10000)
  description?: string;
  @ValidateIf(supplied)
  @IsString()
  @Matches(/\S/u)
  @MaxLength(10000)
  safetyMeasures?: string;
  @ValidateIf(supplied)
  @IsISO8601({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  plannedStartAt?: string;
  @ValidateIf(supplied)
  @IsISO8601({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  plannedEndAt?: string;
}

export class CreatePermitDto {
  @IsInt() @Min(1) @Max(2147483647) workTypeId!: number;
  @IsInt() @Min(1) @Max(2147483647) locationId!: number;
  @IsString() @Matches(/\S/u) @MaxLength(100) title!: string;
  @IsString() @Matches(/\S/u) @MaxLength(10000) description!: string;
  @IsString() @Matches(/\S/u) @MaxLength(10000) safetyMeasures!: string;
  @IsISO8601({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  plannedStartAt!: string;
  @IsISO8601({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  plannedEndAt!: string;
}

export class ApprovalHazardDto {
  @IsString() @Matches(/\S/u) @MaxLength(100) title!: string;
  @IsString() @Matches(/\S/u) @MaxLength(10000) description!: string;
  @IsIn(['GENERAL', 'MAJOR']) severity!: 'GENERAL' | 'MAJOR';
}

export class ApprovePermitDto {
  @IsIn(['APPROVED', 'RETURNED']) result!: 'APPROVED' | 'RETURNED';
  @IsString() @Matches(/\S/u) @MaxLength(10000) opinion!: string;
  @ValidateIf(supplied)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApprovalHazardDto)
  hazards?: ApprovalHazardDto[];
}

export class EmptyPermitActionDto {}

export class ControlPermitDto {
  @IsString() @Matches(/\S/u) @MaxLength(10000) reason!: string;
}

export class CompletePermitDto {
  @Equals(true) siteCleared!: true;
}
