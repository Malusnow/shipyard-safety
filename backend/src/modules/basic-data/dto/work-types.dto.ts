import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

function queryInteger({ value }: { value: unknown }): unknown {
  return typeof value === 'string' && /^\d+$/.test(value)
    ? Number(value)
    : value;
}

export class WorkTypesIdParams {
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id!: number;
}

export class ListWorkTypesQuery {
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
  @IsIn([0, 1])
  status?: number;
}

export class CreateWorkTypesDto {
  @IsString()
  @Matches(/\S/u)
  @MaxLength(50)
  name!: string;
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsString()
  @Matches(/\S/u)
  @MaxLength(500)
  description?: string | null;
}

export class UpdateWorkTypesDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @Matches(/\S/u)
  @MaxLength(50)
  name?: string;
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsString()
  @Matches(/\S/u)
  @MaxLength(500)
  description?: string | null;
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn([0, 1])
  status?: number;
}
