import { ApiError } from '../../../shared/api/request';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import {
  createWorkLocation,
  updateWorkLocation,
  deleteWorkLocation,
} from '../api/basic-data.api';
import type { CreateBasicItemInput, UpdateBasicItemInput } from '../types';

type WorkLocationWrite =
  | { type: 'create'; input: CreateBasicItemInput }
  | { type: 'update'; id: number; input: UpdateBasicItemInput };

export function useWorkLocationMutations(onSaved: () => void) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  function refreshWorkLocations() {
    void queryClient.invalidateQueries({ queryKey: ['work-locations', token] });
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
    mutationFn: (operation: WorkLocationWrite) =>
      operation.type === 'create'
        ? createWorkLocation(operation.input)
        : updateWorkLocation(operation.id, operation.input),
    onError: refreshIdentityOnForbidden,
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      onSaved();
      void message.success('保存成功');
      refreshWorkLocations();
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 0 | 1 }) =>
      updateWorkLocation(id, { status }),
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      void message.success('状态已更新');
      refreshWorkLocations();
    },
    onError: (error) => {
      refreshIdentityOnForbidden(error);
      if (useAuthStore.getState().token === token)
        void message.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteWorkLocation(id),
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      void message.success('删除成功');
      refreshWorkLocations();
    },
    onError: (error) => {
      refreshIdentityOnForbidden(error);
      if (useAuthStore.getState().token === token)
        void message.error(error.message);
    },
  });

  return { writeMutation, statusMutation, deleteMutation };
}
