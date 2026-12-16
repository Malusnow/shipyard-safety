import { useState } from 'react';
import { Alert, Button, Card, Flex, Result, Space, Spin, Tag, Typography } from 'antd';
import { useIsFetching } from '@tanstack/react-query';
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router';
import type { CurrentUser } from '../../auth/types';
import { useAuthStore } from '../../../stores/auth.store';
import { ApiError } from '../../../shared/api/request';
import { useHazardDetailQuery } from '../hooks/useHazardDetailQuery';
import { useHazardAssignmentMutation } from '../hooks/useHazardAssignmentMutation';
import { HazardInfo } from '../components/HazardInfo';
import { HazardHistory } from '../components/HazardHistory';
import { HazardAssignmentModal } from '../components/HazardAssignmentModal';
import { hazardStatuses } from '../hazard-status';
export function HazardDetailPage() {
  const id = Number(useParams().id);
  const user = useOutletContext<CurrentUser>();
  const token = useAuthStore((s) => s.token);
  const navigate = useNavigate();
  const location = useLocation();
  const [action, setAction] = useState<'assign' | 'reassign' | null>(null);
  const query = useHazardDetailQuery(id);
  const mutation = useHazardAssignmentMutation(
    id,
    query.data?.hazard.permitId,
    () => setAction(null),
  );
  const hazardsFetching = useIsFetching({ queryKey: ['hazards', token] });
  const permitFetching = useIsFetching({
    queryKey: ['permits', token, 'detail', query.data?.hazard.permitId],
  });
  const busy =
    mutation.isPending ||
    hazardsFetching > 0 ||
    permitFetching > 0;
  const source: unknown = location.state?.hazardFrom;
  const permitSource: unknown = location.state?.permitFrom;
  const defaultBack =
    user.roleCode === 'WORKER'
      ? '/hazards/tasks'
      : user.roleCode === 'SAFETY_MANAGER'
        ? '/hazards'
        : '/permits/approvals';
  const permitBack =
    query.data && source === `/permits/${query.data.hazard.permitId}`;
  const back = permitBack ? source : defaultBack;
  const backButton = (
    <Button
      onClick={() =>
        void navigate(back, {
          state: permitBack ? { permitFrom: permitSource } : undefined,
        })
      }
    >
      {permitBack ? '返回作业详情' : '返回列表'}
    </Button>
  );
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647)
    return <Result status="404" title="隐患不存在" extra={backButton} />;
  if (query.isPending) return <Spin />;
  if (query.isError && !query.data)
    return (
      <Result
        status={
          query.error instanceof ApiError && query.error.status === 404
            ? '404'
            : 'error'
        }
        title={query.error.message}
        extra={
          <Space>
            {backButton}
            <Button onClick={() => void query.refetch()}>重试</Button>
          </Space>
        }
      />
    );
  if (!query.data) return null;
  const h = query.data.hazard;
  const availableAction =
    h.status === 'UNASSIGNED' && h.assigneeId === null
      ? 'assign'
      : h.status === 'PENDING_RECTIFICATION' && h.assigneeId !== null
        ? 'reassign'
        : null;
  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Flex justify="space-between" align="center" wrap gap={16}>
        <Typography.Title level={2} style={{ margin: 0 }}>
          #{h.id} {h.title}
        </Typography.Title>
        <Space>
          <Tag>{hazardStatuses[h.status]}</Tag>
          <Button
            loading={query.isFetching}
            disabled={mutation.isPending}
            onClick={() => void query.refetch()}
          >
            刷新
          </Button>
          {backButton}
        </Space>
      </Flex>
      {user.roleCode === 'SAFETY_MANAGER' && availableAction && (
        <Button
          type="primary"
          disabled={busy}
          onClick={() => {
            mutation.reset();
            setAction(availableAction);
          }}
        >
          {availableAction === 'assign' ? '首次分配' : '重新分配'}
        </Button>
      )}
      {query.isError && <Alert type="error" title={query.error.message} />}
      <Card title="隐患信息与分配信息">
        <HazardInfo data={query.data} />
      </Card>
      <Card title="整改复查历史">
        <HazardHistory attempts={query.data.attempts} />
      </Card>
      {action && (
        <HazardAssignmentModal
          hazard={h}
          action={action}
          pending={busy}
          error={mutation.error}
          onCancel={() => setAction(null)}
          onSubmit={(assigneeId) => {
            if (!busy) mutation.mutate({ action, assigneeId });
          }}
        />
      )}
    </Space>
  );
}
