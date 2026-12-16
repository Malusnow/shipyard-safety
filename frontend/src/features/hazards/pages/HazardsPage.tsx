import { useEffect } from 'react';
import { Card, Space, Typography } from 'antd';
import { useNavigate, useSearchParams } from 'react-router';
import { hazardStatuses } from '../hazard-status';
import { HazardFilterForm } from '../components/HazardFilterForm';
import { HazardTable } from '../components/HazardTable';
import { useHazardsQuery } from '../hooks/useHazardsQuery';
import type { HazardParams } from '../types';

export function HazardsPage({ title }: { title: string }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // 从 URL 恢复筛选与分页条件。
  const rawStatus = searchParams.get('status');
  const status = Object.keys(hazardStatuses).find(
    (value) => value === rawStatus,
  ) as HazardParams['status'];
  const params: HazardParams = {
    page: Number(searchParams.get('page')) || 1,
    pageSize: Number(searchParams.get('pageSize')) || 20,
    status,
    keyword: searchParams.get('keyword') || undefined,
    severity:
      searchParams.get('severity') === 'GENERAL'
        ? 'GENERAL'
        : searchParams.get('severity') === 'MAJOR'
          ? 'MAJOR'
          : undefined,
    locationId: Number(searchParams.get('locationId')) || undefined,
    permitId: Number(searchParams.get('permitId')) || undefined,
  };

  // 清除 URL 中无效的隐患状态。
  useEffect(() => {
    if (rawStatus !== null && !status) {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.delete('status');
          return next;
        },
        { replace: true },
      );
    }
  }, [rawStatus, status, setSearchParams]);

  function setParams(next: HazardParams) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value !== undefined) search.set(key, String(value));
    }
    setSearchParams(search);
  }

  const query = useHazardsQuery(params);

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={2}>{title}</Typography.Title>
      <Card>
        <HazardFilterForm
          key={searchParams.toString()}
          filters={params}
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
        <HazardTable
          data={query.data}
          loading={query.isFetching}
          error={query.error}
          params={params}
          onRetry={() => void query.refetch()}
          onChange={setParams}
          onView={(h) =>
            void navigate(`/hazards/${h.id}`, {
              state: { hazardFrom: '/hazards' },
            })
          }
        />
      </Card>
    </Space>
  );
}
