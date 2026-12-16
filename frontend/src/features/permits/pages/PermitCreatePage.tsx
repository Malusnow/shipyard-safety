import { Alert, Button, Card, Space, Spin, Typography } from 'antd';
import { useNavigate } from 'react-router';
import { useWorkTypeOptionsQuery } from '../../basic-data/hooks/useWorkTypesQuery';
import { useWorkLocationOptionsQuery } from '../../basic-data/hooks/useWorkLocationsQuery';
import { usePermitMutations } from '../hooks/usePermitMutations';
import { PermitForm } from '../components/PermitForm';

export function PermitCreatePage({ title }: { title: string }) {
  const navigate = useNavigate();
  const types = useWorkTypeOptionsQuery();
  const locations = useWorkLocationOptionsQuery();
  const mutation = usePermitMutations(
    (p) =>
      void navigate(`/permits/${p.id}`, {
        replace: true,
        state: { permitFrom: '/permits/create' },
      }),
  );

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={2}>{title}</Typography.Title>
      <Card>
        {types.isPending || locations.isPending ? (
          <Spin />
        ) : types.isError || locations.isError ? (
          <Alert
            type="error"
            title={types.error?.message ?? locations.error?.message}
            action={
              <Button
                onClick={() => {
                  void types.refetch();
                  void locations.refetch();
                }}
              >
                重试
              </Button>
            }
          />
        ) : !types.data.length || !locations.data.length ? (
          <Alert
            type="warning"
            title="暂无启用的作业类别或地点，请联系安全管理员"
          />
        ) : (
          <PermitForm
            mode="create"
            workTypes={types.data}
            locations={locations.data}
            pending={mutation.isPending}
            error={mutation.error}
            onSubmit={(input) => mutation.mutate({ type: 'create', input })}
            onCancel={() => void navigate('/permits/mine')}
          />
        )}
      </Card>
    </Space>
  );
}
