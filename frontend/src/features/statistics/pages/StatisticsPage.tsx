import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Col,
  Row,
  Skeleton,
  Space,
  Typography,
} from 'antd';
import { useAuthStore } from '../../../stores/auth.store';
import { getStatisticsOverview } from '../api/statistics.api';
import { StatisticsFilterForm } from '../components/StatisticsFilterForm';
import { getDefaultStatisticsParams } from '../statistics-dates';
import { StatisticsSummary } from '../components/StatisticsSummary';
import { TrendChart } from '../components/TrendChart';
import { WorkTypeChart } from '../components/WorkTypeChart';
import { LocationChart } from '../components/LocationChart';
import { SeverityChart } from '../components/SeverityChart';
import type { StatisticsParams } from '../types';
import '../statistics.css';

export function StatisticsPage({ title }: { title: string }) {
  const [initialParams] = useState(getDefaultStatisticsParams);
  const [params, setParams] = useState(initialParams);
  const token = useAuthStore((state) => state.token);
  const query = useQuery({
    queryKey: ['statistics', token, 'overview', params],
    queryFn: ({ signal }) => getStatisticsOverview(params, signal),
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
  });

  // 按筛选条件查询，条件未变时刷新当前统计。
  function search(next: StatisticsParams) {
    if (
      params.startDate === next.startDate &&
      params.endDate === next.endDate &&
      params.granularity === next.granularity
    )
      void query.refetch();
    else setParams(next);
  }

  const data = query.data;

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Typography.Title level={2}>{title}</Typography.Title>
        <Typography.Text type="secondary">
          按指定时间范围分析业务趋势、隐患分布及闭环效率。
        </Typography.Text>
      </div>
      <Card>
        <StatisticsFilterForm
          initialParams={initialParams}
          onSearch={search}
          onReset={search}
          loading={query.isFetching}
        />
      </Card>
      {query.isPending ? (
        <Skeleton active />
      ) : query.isError ? (
        <Alert
          type="error"
          showIcon
          title="统计分析加载失败"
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
        data && (
          <>
            <Typography.Text type="secondary">
              统计范围：{data.range.startDate} 至 {data.range.endDate}
              （上海时区）
              {query.isFetching && '正在更新统计数据…'}
            </Typography.Text>
            <StatisticsSummary summary={data.summary} />
            <Card title="新增业务趋势">
              <TrendChart data={data.trend} />
            </Card>
            <Card title="作业类别分布">
              <Typography.Paragraph type="secondary">
                申请数按申请首次创建时间统计，隐患数按隐患登记时间统计。类别及地点使用当前名称，包含停用项目的历史记录。
              </Typography.Paragraph>
              <WorkTypeChart data={data.workTypes} />
            </Card>
            <Row gutter={[16, 16]}>
              <Col xs={24} xl={14}>
                <Card title="作业地点隐患分布">
                  <LocationChart data={data.locations} />
                </Card>
              </Col>
              <Col xs={24} xl={10}>
                <Card title="隐患等级分布">
                  <SeverityChart data={data.severities} />
                </Card>
              </Col>
            </Row>
          </>
        )
      )}
    </Space>
  );
}
