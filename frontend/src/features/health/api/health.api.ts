import { request } from '../../../shared/api/request';

export interface HealthResponse {
  status: 'ok';
  database: 'connected';
}

export async function getHealth(): Promise<HealthResponse> {
  const response =
    await request.get<HealthResponse>('/health');

  return response.data;
}
