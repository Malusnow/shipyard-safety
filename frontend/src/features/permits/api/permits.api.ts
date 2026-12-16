import { request } from '../../../shared/api/request';
import type { ApiResponse } from '../../../shared/types/api';
import type {
  Permit,
  PermitExecutionOperation,
  PermitInput,
  EditablePermitInput,
  PermitDetail,
  PermitParams,
  ApprovalParams,
  ApprovalRecord,
  ApprovalInput,
  PageResult,
} from '../types';

export async function getPermits(params: PermitParams, signal: AbortSignal) {

  return (
    await request.get<ApiResponse<PageResult<Permit>>>('/permits', {
      params,
      signal,
    })
  ).data.data;
}

export async function getPermit(id: number, signal: AbortSignal) {

  return (
    await request.get<ApiResponse<PermitDetail>>(`/permits/${id}`, { signal })
  ).data.data;
}

export async function getMyApprovals(
  params: ApprovalParams,
  signal: AbortSignal,
) {

  return (
    await request.get<ApiResponse<PageResult<ApprovalRecord>>>(
      '/approvals/mine',
      { params, signal },
    )
  ).data.data;
}

export async function createPermit(input: PermitInput) {

  return (await request.post<ApiResponse<Permit>>('/permits', input)).data.data;
}

export async function editPermit(id: number, input: EditablePermitInput) {

  return (await request.patch<ApiResponse<Permit>>(`/permits/${id}`, input))
    .data.data;
}

export async function permitAction(
  id: number,
  action: 'withdraw' | 'cancel' | 'resubmit',
) {

  return (await request.post<ApiResponse<Permit>>(`/permits/${id}/${action}`))
    .data.data;
}

export async function approvePermit(id: number, input: ApprovalInput) {

  return (
    await request.post<ApiResponse<PermitDetail>>(
      `/permits/${id}/approve`,
      input,
    )
  ).data.data;
}

export async function executePermit(
  id: number,
  operation: PermitExecutionOperation,
) {
  const { type, ...input } = operation;

  return (
    await request.post<ApiResponse<Permit>>(`/permits/${id}/${type}`, input)
  ).data.data;
}
