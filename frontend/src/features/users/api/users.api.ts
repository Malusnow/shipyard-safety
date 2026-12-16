import { request } from '../../../shared/api/request';
import type { ApiResponse } from '../../../shared/types/api';
import type {
  CreateUserInput,
  ResetPasswordInput,
  Role,
  UpdateUserInput,
  User,
  UsersParams,
  UsersResult,
} from '../types';

export async function getUsers(params: UsersParams, signal: AbortSignal) {
  const response = await request.get<ApiResponse<UsersResult>>('/users', {
    params,
    signal,
  });
  return response.data.data;
}

export async function getRoles(signal: AbortSignal) {
  const response = await request.get<ApiResponse<Role[]>>('/roles', { signal });
  return response.data.data;
}

export async function createUser(input: CreateUserInput) {
  const response = await request.post<ApiResponse<User>>('/users', input);
  return response.data.data;
}

export async function updateUser(id: number, input: UpdateUserInput) {
  const response = await request.patch<ApiResponse<User>>(
    `/users/${id}`,
    input,
  );
  return response.data.data;
}

export async function resetUserPassword(id: number, input: ResetPasswordInput) {
  const response = await request.patch<ApiResponse<null>>(
    `/users/${id}/password`,
    input,
  );
  return response.data.data;
}
