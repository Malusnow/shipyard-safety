import { request } from '../../../shared/api/request';
import type { ApiResponse } from '../../../shared/types/api';
import type {
  BasicItem,
  BasicOption,
  BasicDataParams,
  BasicDataResult,
  CreateBasicItemInput,
  UpdateBasicItemInput,
} from '../types';

export async function getWorkTypes(
  params: BasicDataParams,
  signal: AbortSignal,
) {
  const response = await request.get<ApiResponse<BasicDataResult>>(
    '/work-types',
    { params, signal },
  );
  return response.data.data;
}

export async function createWorkType(input: CreateBasicItemInput) {
  const response = await request.post<ApiResponse<BasicItem>>(
    '/work-types',
    input,
  );
  return response.data.data;
}

export async function updateWorkType(id: number, input: UpdateBasicItemInput) {
  const response = await request.patch<ApiResponse<BasicItem>>(
    `/work-types/${id}`,
    input,
  );
  return response.data.data;
}

export async function deleteWorkType(id: number) {
  const response = await request.delete<ApiResponse<null>>(`/work-types/${id}`);
  return response.data.data;
}

export async function getWorkLocations(
  params: BasicDataParams,
  signal: AbortSignal,
) {
  const response = await request.get<ApiResponse<BasicDataResult>>(
    '/work-locations',
    { params, signal },
  );
  return response.data.data;
}

export async function createWorkLocation(input: CreateBasicItemInput) {
  const response = await request.post<ApiResponse<BasicItem>>(
    '/work-locations',
    input,
  );
  return response.data.data;
}

export async function updateWorkLocation(
  id: number,
  input: UpdateBasicItemInput,
) {
  const response = await request.patch<ApiResponse<BasicItem>>(
    `/work-locations/${id}`,
    input,
  );
  return response.data.data;
}

export async function deleteWorkLocation(id: number) {
  const response = await request.delete<ApiResponse<null>>(
    `/work-locations/${id}`,
  );
  return response.data.data;
}

export async function getWorkTypeOptions(signal: AbortSignal) {
  const response = await request.get<ApiResponse<BasicOption[]>>('/work-types/options', { signal });
  return response.data.data;
}

export async function getWorkLocationOptions(signal: AbortSignal) {
  const response = await request.get<ApiResponse<BasicOption[]>>('/work-locations/options', { signal });
  return response.data.data;
}
