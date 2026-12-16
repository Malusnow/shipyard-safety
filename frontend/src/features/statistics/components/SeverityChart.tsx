import { Empty } from 'antd';
import type { StatisticsOverview } from '../types';
import { StatisticsChart } from './StatisticsChart';

export function SeverityChart({
  data,
}: {
  data: StatisticsOverview['severities'];
}) {
  if (data.every((item) => item.hazardCount === 0))
    return <Empty description="所选范围内暂无隐患等级数据" />;

  return (
    <StatisticsChart
      label="一般隐患与重大隐患分布"
      option={{
        color: ['#175cd3', '#d92d20'],
        tooltip: { trigger: 'item', renderMode: 'richText' },
        legend: { bottom: 0 },
        series: [
          {
            type: 'pie',
            radius: ['42%', '65%'],
            center: ['50%', '44%'],
            stillShowZeroSum: false,
            label: { show: false },
            data: data.map((item) => ({
              name: item.severity === 'GENERAL' ? '一般隐患' : '重大隐患',
              value: item.hazardCount,
            })),
          },
        ],
      }}
    />
  );
}
