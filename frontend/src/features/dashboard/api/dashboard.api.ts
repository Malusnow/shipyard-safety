import { request } from '../../../shared/api/request';
import type { ApiResponse } from '../../../shared/types/api';
import type { DashboardOverview } from '../types';

export async function getDashboardOverview(
  signal: AbortSignal,
): Promise<DashboardOverview> {
  const response = await request.get<ApiResponse<DashboardOverview>>(
    '/dashboard/overview',
    { signal },
  );
  return response.data.data;
}
