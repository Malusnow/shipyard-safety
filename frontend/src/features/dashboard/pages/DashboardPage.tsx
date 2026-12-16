import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Skeleton, Space, Typography } from 'antd';
import { useOutletContext } from 'react-router';
import type { CurrentUser } from '../../auth/types';
import { useAuthStore } from '../../../stores/auth.store';
import { getDashboardOverview } from '../api/dashboard.api';
import { dashboardConfig, getDashboardItems } from '../dashboard.config';
import { MetricCards } from '../components/MetricCards';
import { TodoList } from '../components/TodoList';
import { QuickLinks } from '../components/QuickLinks';

export function DashboardPage({ title }: { title: string }) {
  const user = useOutletContext<CurrentUser>();
  const token = useAuthStore((state) => state.token);
  const query = useQuery({
    queryKey: ['dashboard', token, 'overview', user.roleCode],
    queryFn: ({ signal }) => getDashboardOverview(signal),
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
  });

  const items = query.data ? getDashboardItems(query.data) : undefined;

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Typography.Title level={2}>{title}</Typography.Title>
        <Typography.Text type="secondary">
          欢迎，{user.realName}（{user.roleName}）。
        </Typography.Text>
      </div>
      {query.isPending ? (
        <Skeleton active />
      ) : query.isError ? (
        <Alert
          type="error"
          showIcon
          title="工作台加载失败"
          description={query.error.message}
          action={
            <Button
              loading={query.isFetching}
              onClick={() => void query.refetch()}
            >
              重试
            </Button>
          }
        />
      ) : (
        items && (
          <>
            {query.isFetching && (
              <Typography.Text type="secondary">
                正在更新统计数据…
              </Typography.Text>
            )}
            <MetricCards items={items.metrics} />
            {query.data.roleCode === 'WORKER' && (
              <Typography.Text type="secondary">
                已批准申请和待处理申请仅表示申请状态，具体可执行操作请进入详情查看。
              </Typography.Text>
            )}
            {query.data.roleCode !== 'ADMIN' && (
              <TodoList items={items.todos} />
            )}
          </>
        )
      )}
      <QuickLinks items={dashboardConfig[user.roleCode].links} />
    </Space>
  );
}
