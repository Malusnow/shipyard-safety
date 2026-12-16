import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import { ApiError } from '../../../shared/api/request';
import { approvePermit } from '../api/permits.api';
import type { ApprovalInput } from '../types';

export function useApprovalMutation(id: number) {
  const token = useAuthStore((state) => state.token);
  const client = useQueryClient();
  const { message } = App.useApp();
  return useMutation({
    mutationFn: (input: ApprovalInput) => approvePermit(id, input),
    onSuccess: async () => {
      if (useAuthStore.getState().token !== token) return;
      await Promise.all([
        client.invalidateQueries({ queryKey: ['permits', token] }),
        client.invalidateQueries({ queryKey: ['approvals', token] }),
        client.invalidateQueries({ queryKey: ['hazards', token, 'list'] }),
      ]);
      if (useAuthStore.getState().token === token)
        void message.success('审批已提交');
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
