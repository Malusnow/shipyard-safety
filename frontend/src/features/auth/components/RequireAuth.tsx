import { useQuery } from '@tanstack/react-query';
import { Button, Result, Spin } from 'antd';
import { Navigate, Outlet } from 'react-router';
import { useAuthStore } from '../../../stores/auth.store';
import { getCurrentUser } from '../api/auth.api';

export function RequireAuth() {
  const token = useAuthStore((state) => state.token);
  const userQuery = useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: ({ signal }) => getCurrentUser(signal),
    enabled: !!token,
    retry: false,
  });

  if (!token) return <Navigate to="/login" replace />;
  if (userQuery.isPending) {
    return (
      <main className="auth-status">
        <Spin tip="正在确认登录状态">
          <div className="auth-loading" />
        </Spin>
      </main>
    );
  }
  if (userQuery.isError) {
    return (
      <main className="auth-status">
        <Result
          status="error"
          title="暂时无法确认登录状态"
          subTitle={userQuery.error.message}
          extra={
            <Button
              type="primary"
              loading={userQuery.isFetching}
              onClick={() => void userQuery.refetch()}
            >
              重试
            </Button>
          }
        />
      </main>
    );
  }
  return <Outlet context={userQuery.data} />;
}
