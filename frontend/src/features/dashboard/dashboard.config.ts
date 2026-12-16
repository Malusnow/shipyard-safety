import type { DashboardOverview, QuickLink } from './types';

type RoleConfig<R extends DashboardOverview['roleCode']> = {
  metrics: {
    label: string;
    field: keyof Extract<DashboardOverview, { roleCode: R }>['counts'];
  }[];
  todos: {
    label: string;
    field: keyof Extract<DashboardOverview, { roleCode: R }>['counts'];
    to: string;
  }[];
  links: QuickLink[];
};

export const dashboardConfig: {
  [R in DashboardOverview['roleCode']]: RoleConfig<R>;
} = {
  WORKER: {
    metrics: [
      { label: '我的申请总数', field: 'myTotalPermits' },
      { label: '待审批申请', field: 'myPendingPermits' },
      { label: '进行中作业', field: 'myInProgressPermits' },
      { label: '已批准申请', field: 'myApprovedPermits' },
      { label: '待处理申请', field: 'myPendingHandlingPermits' },
      { label: '待整改任务', field: 'myRectificationTasks' },
    ],
    todos: [
      {
        label: '待整改任务',
        field: 'myRectificationTasks',
        to: '/hazards/tasks',
      },
    ],
    links: [
      { label: '新建申请', to: '/permits/create' },
      { label: '我的申请', to: '/permits/mine' },
      { label: '我的整改', to: '/hazards/tasks' },
    ],
  },
  APPROVER: {
    metrics: [
      { label: '待审批申请', field: 'pendingPermits' },
      { label: '本人审批记录', field: 'myApprovals' },
      { label: '本人批准记录', field: 'myApprovedApprovals' },
      { label: '本人退回记录', field: 'myReturnedApprovals' },
    ],
    todos: [
      { label: '待审批申请', field: 'pendingPermits', to: '/permits/pending' },
    ],
    links: [
      { label: '待审批', to: '/permits/pending' },
      { label: '审批历史', to: '/permits/approvals' },
    ],
  },
  SAFETY_MANAGER: {
    metrics: [
      { label: '进行中作业', field: 'inProgressPermits' },
      { label: '暂停作业', field: 'suspendedPermits' },
      { label: '未关闭隐患', field: 'openHazards' },
      { label: '待复查隐患', field: 'pendingReinspections' },
      { label: '待分配隐患', field: 'unassignedHazards' },
    ],
    todos: [
      {
        label: '待分配隐患',
        field: 'unassignedHazards',
        to: '/hazards?status=UNASSIGNED',
      },
      {
        label: '待复查隐患',
        field: 'pendingReinspections',
        to: '/hazards/review',
      },
    ],
    links: [
      { label: '作业监管', to: '/permits/monitor' },
      { label: '隐患管理', to: '/hazards' },
      { label: '整改复查', to: '/hazards/review' },
      { label: '作业类别', to: '/basic-data/types' },
      { label: '作业地点', to: '/basic-data/locations' },
    ],
  },
  ADMIN: {
    metrics: [
      { label: '用户总数', field: 'totalUsers' },
      { label: '启用用户', field: 'enabledUsers' },
      { label: '停用用户', field: 'disabledUsers' },
    ],
    todos: [],
    links: [
      { label: '用户管理', to: '/users' },
      { label: '角色查看', to: '/roles' },
    ],
  },
};

// 将角色指标映射为展示项并筛选非零待办。
function buildItems<K extends string>(
  counts: Record<K, number>,
  config: {
    metrics: { label: string; field: K }[];
    todos: { label: string; field: K; to: string }[];
  },
) {
  return {
    metrics: config.metrics.map(({ label, field }) => ({
      label,
      value: counts[field],
    })),
    todos: config.todos
      .map(({ label, field, to }) => ({
        label,
        to,
        count: counts[field],
      }))
      .filter((item) => item.count > 0),
  };
}

export function getDashboardItems(overview: DashboardOverview) {
  switch (overview.roleCode) {
    case 'WORKER':
      return buildItems(overview.counts, dashboardConfig.WORKER);
    case 'APPROVER':
      return buildItems(overview.counts, dashboardConfig.APPROVER);
    case 'SAFETY_MANAGER':
      return buildItems(overview.counts, dashboardConfig.SAFETY_MANAGER);
    case 'ADMIN':
      return buildItems(overview.counts, dashboardConfig.ADMIN);
  }
}
