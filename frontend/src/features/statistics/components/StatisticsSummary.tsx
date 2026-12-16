import { Card, Col, Row, Statistic } from 'antd';
import type { StatisticsOverview } from '../types';

function durationText(seconds: number | null) {
  if (seconds === null) return '暂无数据';
  const [amount, unit] =
    seconds >= 86400
      ? [seconds / 86400, '天']
      : seconds >= 3600
        ? [seconds / 3600, '小时']
        : seconds >= 60
          ? [seconds / 60, '分钟']
          : [seconds, '秒'];
  return `${Number(Number(amount).toFixed(2))}${unit}`;
}

export function StatisticsSummary({
  summary,
}: {
  summary: StatisticsOverview['summary'];
}) {
  return (
    <>
      <Row gutter={[16, 16]}>
        {[
          { title: '新增作业申请数', value: summary.newPermitCount },
          { title: '新增隐患数', value: summary.newHazardCount },
          {
            title: '隐患闭环率',
            value:
              summary.closureRate === null
                ? '暂无数据'
                : `${summary.closureRate.toFixed(2)}%`,
          },
          {
            title: '平均闭环耗时',
            value: durationText(summary.averageClosureDurationSeconds),
          },
        ].map((item) => (
          <Col key={item.title} xs={24} sm={12} xl={6}>
            <Card>
              <Statistic title={item.title} value={item.value} />
            </Card>
          </Col>
        ))}
      </Row>
    </>
  );
}
