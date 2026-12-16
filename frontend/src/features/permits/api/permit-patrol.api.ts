import { request } from '../../../shared/api/request';
import type { ApiResponse } from '../../../shared/types/api';
import type { Permit, PermitHazard, PermitPatrolInput } from '../types';

export async function registerPermitPatrol(input: PermitPatrolInput) {

  return (
    await request.post<ApiResponse<{ hazard: PermitHazard; permit: Permit }>>(
      '/hazards',
      input,
    )
  ).data.data;
}
