import { request } from '../../../shared/api/request';
import type { ApiResponse } from '../../../shared/types/api';
import type {
  ChangePasswordInput,
  CurrentUser,
  LoginInput,
  LoginResult,
} from '../types';

export async function login(input: LoginInput): Promise<LoginResult> {
  const response = await request.post<ApiResponse<LoginResult>>(
    '/auth/login',
    input,
  );
  return response.data.data;
}

export async function getCurrentUser(
  signal: AbortSignal,
): Promise<CurrentUser> {
  const response = await request.get<ApiResponse<CurrentUser>>('/auth/me', {
    signal,
  });
  return response.data.data;
}

export async function changePassword(
  input: ChangePasswordInput,
): Promise<void> {
  await request.patch<ApiResponse<null>>('/auth/password', input);
}
