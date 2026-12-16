import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import { ApiError } from '../../../shared/api/request';
import { createPermit, editPermit, permitAction } from '../api/permits.api';
import type { Permit, PermitInput, EditablePermitInput } from '../types';

type Operation =
  | { type: 'create'; input: PermitInput }
  | { type: 'edit'; id: number; input: EditablePermitInput }
  | { type: 'withdraw' | 'cancel' | 'resubmit'; id: number };

export function usePermitMutations(onSaved: (permit: Permit) => void) {
  const token = useAuthStore((state) => state.token);
  const client = useQueryClient();
  const { message } = App.useApp();
  return useMutation({
    mutationFn: (op: Operation) =>
      op.type === 'create'
        ? createPermit(op.input)
        : op.type === 'edit'
          ? editPermit(op.id, op.input)
          : permitAction(op.id, op.type),
    onSuccess: async (permit) => {
      if (useAuthStore.getState().token !== token) return;
      await client.invalidateQueries({ queryKey: ['permits', token] });
      if (useAuthStore.getState().token !== token) return;
      void message.success('操作成功');
      onSaved(permit);
    },
    onError: (error) => {
      if (useAuthStore.getState().token !== token) return;
      if (error instanceof ApiError && error.status === 403)
        void client.invalidateQueries({ queryKey: ['auth', 'me', token] });
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 404)
      )
        void client.invalidateQueries({ queryKey: ['permits', token] });
    },
  });
}
