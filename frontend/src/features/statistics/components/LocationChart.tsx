import { Empty } from 'antd';
import type { StatisticsOverview } from '../types';
import { StatisticsChart } from './StatisticsChart';

export function LocationChart({
  data,
}: {
  data: StatisticsOverview['locations'];
}) {
  if (!data.length) return <Empty description="所选范围内暂无地点隐患数据" />;

  return (
    <div className="statistics-location-scroll">
      <StatisticsChart
        label="各作业地点隐患数量"
        height={Math.max(320, data.length * 42 + 70)}
        option={{
          color: ['#175cd3'],
          tooltip: {
            trigger: 'item',
            renderMode: 'richText',
            confine: true,
            formatter: (params) => {
              const item = Array.isArray(params) ? params[0] : params;
              return `${String(item.name).replace(/(.{20})/g, '$1\n')}\n隐患数量：${item.value}`;
            },
          },
          grid: { left: 140, right: 40, top: 20, bottom: 35 },
          xAxis: { type: 'value', minInterval: 1 },
          yAxis: {
            tooltip: { show: true },
            type: 'category',
            inverse: true,
            data: data.map((item) => item.locationName),
            axisLabel: { width: 120, overflow: 'truncate' },
          },
          series: [
            {
              name: '隐患数量',
              type: 'bar',
              label: { show: true, position: 'right' },
              data: data.map((item) => ({
                name: item.locationName,
                value: item.hazardCount,
              })),
            },
          ],
        }}
      />
    </div>
  );
}
