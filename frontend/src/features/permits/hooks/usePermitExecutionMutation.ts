import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import { ApiError } from '../../../shared/api/request';
import { executePermit } from '../api/permits.api';
import type { PermitExecutionOperation } from '../types';

export function usePermitExecutionMutation(id: number, onSaved: () => void) {
  const token = useAuthStore((state) => state.token);
  const client = useQueryClient();
  const { message } = App.useApp();

  return useMutation({
    mutationFn: (input: PermitExecutionOperation) => executePermit(id, input),

    // 刷新当前会话的作业数据后再关闭弹窗。
    onSuccess: async () => {
      if (useAuthStore.getState().token !== token) return;

      await client.invalidateQueries({ queryKey: ['permits', token] });

      if (useAuthStore.getState().token !== token) return;

      void message.success('操作成功');
      onSaved();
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
