import { request } from '../../../shared/api/request';
import type { ApiResponse } from '../../../shared/types/api';
import type { PageResult } from '../../permits/types';
import type {
  Assignee,
  Hazard,
  HazardDetail,
  HazardParams,
  RectificationInput,
  ReinspectionInput,
} from '../types';

export async function getHazards(params: HazardParams, signal: AbortSignal) {
  return (
    await request.get<ApiResponse<PageResult<Hazard>>>('/hazards', {
      params,
      signal,
    })
  ).data.data;
}

export async function getHazard(id: number, signal: AbortSignal) {
  return (
    await request.get<ApiResponse<HazardDetail>>(`/hazards/${id}`, { signal })
  ).data.data;
}

export async function getAssignees(
  page: number,
  keyword: string,
  signal: AbortSignal,
) {
  return (
    await request.get<ApiResponse<PageResult<Assignee>>>('/hazards/assignees', {
      params: { page, pageSize: 20, keyword: keyword || undefined },
      signal,
    })
  ).data.data;
}

export async function assignHazard(
  id: number,
  action: 'assign' | 'reassign',
  assigneeId: number,
) {
  return (
    await request.post<ApiResponse<Hazard>>(`/hazards/${id}/${action}`, {
      assigneeId,
    })
  ).data.data;
}

export async function submitRectification(
  id: number,
  input: RectificationInput,
) {
  return (
    await request.post<
      ApiResponse<{
        hazard: Hazard;
        rectification: HazardDetail['attempts'][number]['rectification'];
      }>
    >(`/hazards/${id}/rectifications`, input)
  ).data.data;
}

export async function submitReinspection(id: number, input: ReinspectionInput) {
  return (
    await request.post<
      ApiResponse<{
        hazard: Hazard;
        reinspection: NonNullable<
          HazardDetail['attempts'][number]['reinspection']
        >;
      }>
    >(`/hazards/${id}/reinspections`, input)
  ).data.data;
}
