export interface WorkerCounts {
  myTotalPermits: number;
  myPendingPermits: number;
  myInProgressPermits: number;
  myRectificationTasks: number;
  myApprovedPermits: number;
  myPendingHandlingPermits: number;
}

export interface ApproverCounts {
  pendingPermits: number;
  myApprovals: number;
  myApprovedApprovals: number;
  myReturnedApprovals: number;
}

export interface SafetyCounts {
  inProgressPermits: number;
  suspendedPermits: number;
  openHazards: number;
  pendingReinspections: number;
  unassignedHazards: number;
}

export interface AdminCounts {
  totalUsers: number;
  enabledUsers: number;
  disabledUsers: number;
}

export type DashboardOverview =
  | { roleCode: 'WORKER'; counts: WorkerCounts }
  | { roleCode: 'APPROVER'; counts: ApproverCounts }
  | { roleCode: 'SAFETY_MANAGER'; counts: SafetyCounts }
  | { roleCode: 'ADMIN'; counts: AdminCounts };

export interface MetricItem {
  label: string;
  value: number;
}

export interface QuickLink {
  label: string;
  to: string;
}

export interface TodoItem extends QuickLink {
  count: number;
}
