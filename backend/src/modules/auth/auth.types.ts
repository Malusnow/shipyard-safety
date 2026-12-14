import type { Request } from 'express';

export type RoleCode = 'WORKER' | 'APPROVER' | 'SAFETY_MANAGER' | 'ADMIN';

export interface CurrentUser {
  id: number;
  employeeNo: string;
  realName: string;
  roleId: number;
  roleCode: RoleCode;
  roleName: string;
  status: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticatedRequest extends Request {
  user: CurrentUser;
}
