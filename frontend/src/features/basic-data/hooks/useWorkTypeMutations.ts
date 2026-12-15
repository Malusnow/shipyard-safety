import { ApiError } from '../../../shared/api/request';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import {
  createWorkType,
  updateWorkType,
  deleteWorkType,
} from '../api/basic-data.api';
import type { CreateBasicItemInput, UpdateBasicItemInput } from '../types';

type WorkTypeWrite =
  | { type: 'create'; input: CreateBasicItemInput }
  | { type: 'update'; id: number; input: UpdateBasicItemInput };

export function useWorkTypeMutations(onSaved: () => void) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  function refreshWorkTypes() {
    void queryClient.invalidateQueries({ queryKey: ['work-types', token] });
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
    mutationFn: (operation: WorkTypeWrite) =>
      operation.type === 'create'
        ? createWorkType(operation.input)
        : updateWorkType(operation.id, operation.input),
    onError: refreshIdentityOnForbidden,
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      onSaved();
      void message.success('保存成功');
      refreshWorkTypes();
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 0 | 1 }) =>
      updateWorkType(id, { status }),
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      void message.success('状态已更新');
      refreshWorkTypes();
    },
    onError: (error) => {
      refreshIdentityOnForbidden(error);
      if (useAuthStore.getState().token === token)
        void message.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteWorkType(id),
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      void message.success('删除成功');
      refreshWorkTypes();
    },
    onError: (error) => {
      refreshIdentityOnForbidden(error);
      if (useAuthStore.getState().token === token)
        void message.error(error.message);
    },
  });

  return { writeMutation, statusMutation, deleteMutation };
}
