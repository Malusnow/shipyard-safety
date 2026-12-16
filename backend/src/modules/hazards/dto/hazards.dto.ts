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
