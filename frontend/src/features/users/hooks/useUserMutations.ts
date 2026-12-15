import { ApiError } from '../../../shared/api/request';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import { createUser, resetUserPassword, updateUser } from '../api/users.api';
import type {
  CreateUserInput,
  ResetPasswordInput,
  UpdateUserInput,
} from '../types';

type UserWrite =
  | { type: 'create'; input: CreateUserInput }
  | { type: 'update'; id: number; input: UpdateUserInput };

export function useUserMutations(currentUserId: number, onSaved: () => void) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  function refreshUsers() {
    void queryClient.invalidateQueries({ queryKey: ['users', token] });
  }

  function refreshIdentityOnForbidden(error: Error) {
    if (
      useAuthStore.getState().token === token &&
      error instanceof ApiError &&
      error.status === 403
    ) {
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me', token] });
    }
  }

  const writeMutation = useMutation({
    mutationFn: (operation: UserWrite) =>
      operation.type === 'create'
        ? createUser(operation.input)
        : updateUser(operation.id, operation.input),
    onError: refreshIdentityOnForbidden,
    onSuccess: (user) => {
      if (useAuthStore.getState().token !== token) return;
      if (user.id === currentUserId)
        queryClient.setQueryData(['auth', 'me', token], user);
      onSaved();
      void message.success('保存成功');
      refreshUsers();
    },
  });

  const passwordMutation = useMutation({
    mutationFn: ({ id, input }: { id: number; input: ResetPasswordInput }) =>
      resetUserPassword(id, input),
    onError: refreshIdentityOnForbidden,
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      onSaved();
      void message.success('密码已重置');
      refreshUsers();
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 0 | 1 }) =>
      updateUser(id, { status }),
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      void message.success('状态已更新');
      refreshUsers();
    },
    onError: (error) => {
      refreshIdentityOnForbidden(error);
      if (useAuthStore.getState().token === token)
        void message.error(error.message);
    },
  });
  
  return { writeMutation, passwordMutation, statusMutation };
}
