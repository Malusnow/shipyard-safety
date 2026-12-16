import type { CurrentUser } from '../auth/types';

export type User = CurrentUser;

export interface Role {
  id: number;
  code: CurrentUser['roleCode'];
  name: string;
  description: string | null;
}

export interface UserFilters {
  keyword?: string;
  roleId?: number;
  status?: 0 | 1;
}

export interface UsersParams extends UserFilters {
  page: number;
  pageSize: number;
}

export interface UsersResult {
  items: User[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CreateUserInput {
  employeeNo: string;
  realName: string;
  roleId: number;
  password: string;
}

export interface UpdateUserInput {
  realName?: string;
  roleId?: number;
  status?: 0 | 1;
}

export interface ResetPasswordInput {
  newPassword: string;
}
