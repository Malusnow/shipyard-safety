import { Empty } from 'antd';
import type { StatisticsOverview } from '../types';
import { StatisticsChart } from './StatisticsChart';

export function TrendChart({ data }: { data: StatisticsOverview['trend'] }) {
  if (!data.some((item) => item.permitCount > 0 || item.hazardCount > 0))
    return <Empty description="所选范围内暂无新增申请及隐患" />;

  return (
    <StatisticsChart
      label="作业申请与隐患登记趋势"
      option={{
        color: ['#175cd3', '#f79009'],
        tooltip: { trigger: 'axis', renderMode: 'richText' },
        legend: { top: 0, data: ['作业申请数量', '隐患登记数量'] },
        grid: { left: 48, right: 24, top: 45, bottom: 40, containLabel: true },
        xAxis: {
          type: 'category',
          data: data.map((item) => item.period),
          boundaryGap: false,
        },
        yAxis: { type: 'value', minInterval: 1 },
        series: [
          {
            name: '作业申请数量',
            type: 'line',
            showSymbol: data.length === 1,
            data: data.map((item) => item.permitCount),
          },
          {
            name: '隐患登记数量',
            type: 'line',
            showSymbol: data.length === 1,
            data: data.map((item) => item.hazardCount),
          },
        ],
      }}
    />
  );
}
