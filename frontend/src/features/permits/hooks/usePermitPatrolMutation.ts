import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import { ApiError } from '../../../shared/api/request';
import { registerPermitPatrol } from '../api/permit-patrol.api';
import type { PermitPatrolInput } from '../types';

export function usePermitPatrolMutation(id: number, onSaved: () => void) {
  const token = useAuthStore((state) => state.token);
  const client = useQueryClient();
  const { message } = App.useApp();

  return useMutation({
    mutationFn: (input: PermitPatrolInput) =>
      registerPermitPatrol({ ...input, permitId: id }),

    // 刷新当前会话的作业数据后再关闭弹窗。
    onSuccess: async () => {
      if (useAuthStore.getState().token !== token) return;

      await client.invalidateQueries({ queryKey: ['permits', token] });
      await client.invalidateQueries({ queryKey: ['hazards', token, 'list'] });

      if (useAuthStore.getState().token !== token) return;

      void message.success('巡查隐患已登记');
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
