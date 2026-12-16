import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { PermitStatus } from './types';

dayjs.extend(utc);

dayjs.extend(timezone);

export const permitStatuses: Record<
  PermitStatus,
  { label: string; color: string }
> = {
  PENDING: { label: '待审批', color: 'processing' },
  RETURNED: { label: '已退回', color: 'warning' },
  APPROVED: { label: '已批准', color: 'success' },
  IN_PROGRESS: { label: '作业中', color: 'processing' },
  SUSPENDED: { label: '已暂停', color: 'warning' },
  COMPLETED: { label: '已完成', color: 'success' },
  WITHDRAWN: { label: '已撤回', color: 'default' },
  CANCELLED: { label: '已取消', color: 'default' },
  TERMINATED: { label: '已终止', color: 'error' },
};

export function formatPermitTime(value: string) {
  return dayjs(value).tz('Asia/Shanghai').format('YYYY-MM-DD HH:mm:ss');
}

export { dayjs };
