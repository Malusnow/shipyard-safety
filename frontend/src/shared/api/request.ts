import axios from 'axios';
import { queryClient } from '../../app/query-client';
import { useAuthStore } from '../../stores/auth.store';
import type { ApiErrorResponse } from '../types/api';

export const request = axios.create({ baseURL: '/api', timeout: 10000 });

request.interceptors.request.use((config) => {
  const { token } = useAuthStore.getState();
  if (token && config.url !== '/auth/login') {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

request.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      const { token } = useAuthStore.getState();
      // 旧请求的 401 不应清除切换账号后签发的新 Token。
      if (
        error.response?.status === 401 &&
        error.config?.url !== '/auth/login' &&
        token &&
        error.config?.headers.get('Authorization') === `Bearer ${token}`
      ) {
        void queryClient.cancelQueries();
        queryClient.clear();
        useAuthStore.getState().setToken(null);
      }
      error.message = error.response
        ? (error.response.data?.message ?? '请求失败，请稍后重试')
        : error.code === 'ECONNABORTED'
          ? '请求超时，请稍后重试'
          : '无法连接服务器，请稍后重试';
    }
    return Promise.reject(error);
  },
);
