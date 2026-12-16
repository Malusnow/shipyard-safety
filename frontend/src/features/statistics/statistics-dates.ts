import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { StatisticsParams } from './types';

dayjs.extend(utc);

dayjs.extend(timezone);

export function getDefaultStatisticsParams(): StatisticsParams {
  const today = dayjs().tz('Asia/Shanghai');
  return {
    startDate: today.subtract(29, 'day').format('YYYY-MM-DD'),
    endDate: today.format('YYYY-MM-DD'),
    granularity: 'day',
  };
}
