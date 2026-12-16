import { useEffect, useRef } from 'react';
import { init, use as registerCharts, type ComposeOption } from 'echarts/core';
import {
  LineChart,
  BarChart,
  PieChart,
  type LineSeriesOption,
  type BarSeriesOption,
  type PieSeriesOption,
} from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  type GridComponentOption,
  type TooltipComponentOption,
  type LegendComponentOption,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

registerCharts([
  LineChart,
  BarChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CanvasRenderer,
]);

export type StatisticsChartOption = ComposeOption<
  | LineSeriesOption
  | BarSeriesOption
  | PieSeriesOption
  | GridComponentOption
  | TooltipComponentOption
  | LegendComponentOption
>;

export function StatisticsChart({
  option,
  height = 320,
  minWidth,
  label,
}: {
  option: StatisticsChartOption;
  height?: number;
  minWidth?: number;
  label: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<ReturnType<typeof init> | null>(null);

  // 管理图表实例、尺寸监听与资源释放。
  useEffect(() => {
    const chart = init(container.current!);
    instance.current = chart;
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(container.current!);

    return () => {
      observer.disconnect();
      chart.dispose();
      instance.current = null;
    };
  }, []);

  // 同步图表配置。
  useEffect(() => {
    instance.current!.setOption(
      { ...option, animation: false },
      { notMerge: true },
    );
  }, [option]);

  return (
    <div
      ref={container}
      role="img"
      aria-label={label}
      style={{ width: '100%', height, minWidth }}
    />
  );
}
