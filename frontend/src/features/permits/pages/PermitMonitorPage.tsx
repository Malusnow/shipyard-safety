import { useState } from 'react';
import { Card, Space, Typography } from 'antd';
import { useNavigate } from 'react-router';
import { PermitFilterForm } from '../components/PermitFilterForm';
import { PermitTable } from '../components/PermitTable';
import { usePermitsQuery } from '../hooks/usePermitsQuery';
import type { PermitParams } from '../types';

export function PermitMonitorPage({ title }: { title: string }) {
  const navigate = useNavigate();
  const [params, setParams] = useState<PermitParams>({ page: 1, pageSize: 20 });
  const query = usePermitsQuery(params);

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={2}>{title}</Typography.Title>
      <Card>
        <PermitFilterForm
          pendingOnly={false}
          onSearch={(values) =>
            setParams({
              ...values,
              keyword: values.keyword?.trim() || undefined,
              page: 1,
              pageSize: params.pageSize,
            })
          }
          onReset={() => setParams({ page: 1, pageSize: params.pageSize })}
        />
      </Card>

      <Card>
        <PermitTable
          data={query.data}
          loading={query.isFetching}
          error={query.error}
          params={params}
          pendingOnly={false}
          showActualTimes
          onRetry={() => void query.refetch()}
          onChange={setParams}
          onView={(p) =>
            void navigate(`/permits/${p.id}`, {
              state: { permitFrom: '/permits/monitor' },
            })
          }
        />
      </Card>
    </Space>
  );
}
