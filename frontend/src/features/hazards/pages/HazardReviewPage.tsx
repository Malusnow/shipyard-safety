import { useState } from 'react';
import { Card, Space, Typography } from 'antd';
import { useNavigate } from 'react-router';
import { HazardFilterForm } from '../components/HazardFilterForm';
import { HazardTable } from '../components/HazardTable';
import { useHazardsQuery } from '../hooks/useHazardsQuery';
import type { HazardParams } from '../types';

export function HazardReviewPage({ title }: { title: string }) {
  const navigate = useNavigate();
  const defaults: HazardParams = {
    page: 1,
    pageSize: 20,
    status: 'PENDING_REINSPECTION',
  };
  const [params, setParams] = useState<HazardParams>(defaults);
  const query = useHazardsQuery(params);

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={2}>{title}</Typography.Title>
      <Card>
        <HazardFilterForm
          fixedStatus={defaults.status}
          onSearch={(values) =>
            setParams({
              ...values,
              status: 'PENDING_REINSPECTION',
              keyword: values.keyword?.trim() || undefined,
              page: 1,
              pageSize: params.pageSize,
            })
          }
          onReset={() => setParams({ ...defaults, pageSize: params.pageSize })}
        />
      </Card>
      <Card>
        <HazardTable
          data={query.data}
          loading={query.isFetching}
          error={query.error}
          params={params}
          onRetry={() => void query.refetch()}
          onChange={setParams}
          onView={(h) =>
            void navigate(`/hazards/${h.id}`, {
              state: { hazardFrom: '/hazards/review' },
            })
          }
        />
      </Card>
    </Space>
  );
}
