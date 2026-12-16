import { IsIn, IsISO8601, Matches, ValidateIf } from 'class-validator';

export class StatisticsQuery {
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsISO8601({ strict: true })
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)
  startDate?: string;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsISO8601({ strict: true })
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)
  endDate?: string;

  @IsIn(['day', 'month'])
  granularity: 'day' | 'month' = 'day';
}
