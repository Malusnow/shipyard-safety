import { useState } from 'react';
import { Button, Card, Flex, Space, Typography } from 'antd';
import { useNavigate } from 'react-router';
import { PermitFilterForm } from '../components/PermitFilterForm';
import { PermitTable } from '../components/PermitTable';
import { usePermitsQuery } from '../hooks/usePermitsQuery';
import type { PermitParams } from '../types';

export function MyPermitsPage({ title }: { title: string }) {
  const navigate = useNavigate();
  const [params, setParams] = useState<PermitParams>({ page: 1, pageSize: 20 });
  const query = usePermitsQuery(params);

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Flex justify="space-between" align="center">
        <Typography.Title level={2} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        <Button type="primary" onClick={() => void navigate('/permits/create')}>
          新建申请
        </Button>
      </Flex>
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
          onRetry={() => void query.refetch()}
          onChange={setParams}
          onView={(p) =>
            void navigate(`/permits/${p.id}`, {
              state: { permitFrom: '/permits/mine' },
            })
          }
        />
      </Card>
    </Space>
  );
}
