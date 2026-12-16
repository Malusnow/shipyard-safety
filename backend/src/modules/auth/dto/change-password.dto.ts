import { IsString, Matches, MinLength, ValidateBy } from 'class-validator';

export class ChangePasswordDto {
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
  oldPassword!: string;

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
