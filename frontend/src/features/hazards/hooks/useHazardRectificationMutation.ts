import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import { ApiError } from '../../../shared/api/request';
import { submitRectification } from '../api/hazards.api';
import type { RectificationInput } from '../types';

export function useHazardRectificationMutation(
  id: number,
  permitId: number | undefined,
  onSaved: () => void,
) {
  const token = useAuthStore((s) => s.token);
  const client = useQueryClient();
  const { message } = App.useApp();

  // 同步隐患列表、详情及关联作业缓存。
  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['hazards', token, 'list'] }),
      client.invalidateQueries({ queryKey: ['hazards', token, 'detail', id] }),
      client.invalidateQueries({
        queryKey: ['permits', token, 'detail', permitId],
      }),
    ]);
  }

  return useMutation({
    mutationFn: (input: RectificationInput) => submitRectification(id, input),
    onSuccess: async () => {
      if (useAuthStore.getState().token !== token) return;
      onSaved();
      void message.success('整改提交成功');
      await refresh();
    },
    onError: (error) => {
      if (useAuthStore.getState().token !== token) return;
      if (error instanceof ApiError && error.status === 403)
        void client.invalidateQueries({ queryKey: ['auth', 'me', token] });
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 404)
      )
        void refresh();
    },
  });
}
