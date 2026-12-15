import axios from 'axios';
import { queryClient } from '../../app/query-client';
import { useAuthStore } from '../../stores/auth.store';

// 统一请求错误
export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly raw?: unknown;

  constructor(message: string, status?: number, code?: string, raw?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.raw = raw;
  }
}

// 登录请求识别
function isLoginRequest(url?: string): boolean {
  return url !== undefined && /^\/?auth\/login/.test(url);
}

export const request = axios.create({ baseURL: '/api', timeout: 10000 });

// 请求认证
request.interceptors.request.use((config) => {
  const { token } = useAuthStore.getState();

  if (token && !isLoginRequest(config.url)) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  return config;
});

// 响应错误处理
request.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // 主动取消
    if (axios.isCancel(error)) return Promise.reject(error);

    if (axios.isAxiosError<unknown>(error)) {
      const { token } = useAuthStore.getState();

      // 当前会话的 401 清理
      if (
        error.response?.status === 401 &&
        !isLoginRequest(error.config?.url) &&
        token &&
        error.config?.headers.get('Authorization') === `Bearer ${token}`
      ) {
        void queryClient.cancelQueries();
        queryClient.clear();
        useAuthStore.getState().setToken(null);
      }

      // 错误信息与业务错误码
      const data: unknown = error.response?.data;
      const body = typeof data === 'object' && data !== null ? data : undefined;
      const message =
        body && 'message' in body && typeof body.message === 'string'
          ? body.message
          : error.response
            ? '请求失败，请稍后重试'
            : error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
              ? '请求超时，请稍后重试'
              : '无法连接服务器，请稍后重试';
      const code =
        body && 'code' in body && typeof body.code === 'string'
          ? body.code
          : error.code;

      return Promise.reject(
        new ApiError(message, error.response?.status, code, error),
      );
    }

    return Promise.reject(error);
  },
);
