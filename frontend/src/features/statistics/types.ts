export interface StatisticsParams {
  startDate: string;
  endDate: string;
  granularity: 'day' | 'month';
}

export interface StatisticsOverview {
  range: StatisticsParams & { timezone: 'Asia/Shanghai' };
  summary: {
    newPermitCount: number;
    newHazardCount: number;
    closedHazardCount: number;
    closureRate: number | null;
    averageClosureDurationSeconds: number | null;
  };
  trend: { period: string; permitCount: number; hazardCount: number }[];
  workTypes: {
    workTypeId: number;
    workTypeName: string;
    permitCount: number;
    hazardCount: number;
  }[];
  locations: {
    locationId: number;
    locationName: string;
    hazardCount: number;
  }[];
  severities: { severity: 'GENERAL' | 'MAJOR'; hazardCount: number }[];
}
