import {
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateBy,
} from 'class-validator';

export class LoginDto {
  @IsString()
  @Matches(/\S/u)
  @MaxLength(32)
  employeeNo!: string;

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
