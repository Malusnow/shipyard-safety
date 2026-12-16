import { Empty } from 'antd';
import type { StatisticsOverview } from '../types';
import { StatisticsChart } from './StatisticsChart';

export function WorkTypeChart({
  data,
}: {
  data: StatisticsOverview['workTypes'];
}) {
  if (!data.length) return <Empty description="所选范围内暂无作业类别数据" />;

  return (
    <div className="statistics-chart-scroll">
      <StatisticsChart
        label="各作业类别申请数量及隐患数量"
        minWidth={Math.max(480, data.length * 110)}
        option={{
          color: ['#175cd3', '#f79009'],
          legend: { top: 0, left: 32, data: ['申请数量', '隐患数量'] },
          tooltip: {
            trigger: 'axis',
            renderMode: 'richText',
            confine: true,
            formatter: (params) => {
              const items = Array.isArray(params) ? params : [params];
              return [
                String(items[0].name).replace(/(.{20})/g, '$1\n'),
                ...items.map((item) => `${item.seriesName}：${item.value}`),
              ].join('\n');
            },
            axisPointer: { type: 'shadow' },
            valueFormatter: (value) => `${value}项`,
          },
          grid: {
            left: 32,
            right: 24,
            top: 45,
            bottom: 55,
            containLabel: true,
          },
          xAxis: {
            type: 'category',
            data: data.map((item) => item.workTypeName),
            axisLabel: { interval: 0, width: 90, overflow: 'truncate' },
            tooltip: { show: true },
          },
          yAxis: { type: 'value', minInterval: 1 },
          series: [
            {
              name: '申请数量',
              type: 'bar',
              data: data.map((item) => ({
                value: item.permitCount,
                name: item.workTypeName,
              })),
            },
            {
              name: '隐患数量',
              type: 'bar',
              data: data.map((item) => ({
                value: item.hazardCount,
                name: item.workTypeName,
              })),
            },
          ],
        }}
      />
    </div>
  );
}
