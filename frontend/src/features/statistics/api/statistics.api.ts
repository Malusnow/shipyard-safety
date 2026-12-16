import { request } from '../../../shared/api/request';
import type { ApiResponse } from '../../../shared/types/api';
import type { StatisticsOverview, StatisticsParams } from '../types';

export async function getStatisticsOverview(
  params: StatisticsParams,
  signal: AbortSignal,
): Promise<StatisticsOverview> {
  const response = await request.get<ApiResponse<StatisticsOverview>>(
    '/statistics/overview',
    { params, signal },
  );
  return response.data.data;
}
