export interface LoginInput {
  employeeNo: string;
  password: string;
}

export interface CurrentUser {
  id: number;
  employeeNo: string;
  realName: string;
  roleId: number;
  roleCode: 'WORKER' | 'APPROVER' | 'SAFETY_MANAGER' | 'ADMIN';
  roleName: string;
  status: number;
  createdAt: string;
  updatedAt: string;
}

export interface LoginResult {
  accessToken: string;
  expiresIn: number;
  user: CurrentUser;
}

export interface ChangePasswordInput {
  oldPassword: string;
  newPassword: string;
}
