import { ProfilePage } from '../features/auth/pages/ProfilePage';
import { HazardReviewPage } from '../features/hazards/pages/HazardReviewPage';
import { HazardsPage } from '../features/hazards/pages/HazardsPage';
import { MyRectificationTasksPage } from '../features/hazards/pages/MyRectificationTasksPage';
import { HazardDetailPage } from '../features/hazards/pages/HazardDetailPage';
import { PermitDetailPage } from '../features/permits/pages/PermitDetailPage';
import { PermitMonitorPage } from '../features/permits/pages/PermitMonitorPage';
import { MyApprovalsPage } from '../features/permits/pages/MyApprovalsPage';
import { PendingPermitsPage } from '../features/permits/pages/PendingPermitsPage';
import { PermitCreatePage } from '../features/permits/pages/PermitCreatePage';
import { MyPermitsPage } from '../features/permits/pages/MyPermitsPage';
import type { ComponentType, ReactNode } from 'react';
import {
  DashboardOutlined,
  FileTextOutlined,
  PlusCircleOutlined,
  ToolOutlined,
  AuditOutlined,
  HistoryOutlined,
  MonitorOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  TagsOutlined,
  EnvironmentOutlined,
  BarChartOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { WorkTypesPage } from '../features/basic-data/pages/WorkTypesPage';
import { WorkLocationsPage } from '../features/basic-data/pages/WorkLocationsPage';
import { UsersPage } from '../features/users/pages/UsersPage';
import { RolesPage } from '../features/users/pages/RolesPage';
import { DashboardPage } from '../features/dashboard/pages/DashboardPage';
import type { CurrentUser } from '../features/auth/types';
import { StatisticsPage } from '../features/statistics/pages/StatisticsPage';

type RoleCode = CurrentUser['roleCode'];

interface PageRoute {
  kind: 'page';
  path: string;
  title: string;
  component: ComponentType<{ title: string }>;
  roles: RoleCode[];
  activeMenuByRole?: Partial<Record<RoleCode, string>>;
  hidden?: boolean;
  icon?: ReactNode;
}

interface MenuGroup {
  kind: 'group';
  key: string;
  title: string;
  icon?: ReactNode;
  children: PageRoute[];
}

type AppRoute = PageRoute | MenuGroup;

const allRoles: RoleCode[] = [
  'WORKER',
  'APPROVER',
  'SAFETY_MANAGER',
  'ADMIN',
];

// 统一声明页面权限、菜单结构与详情页归属。
export const appRoutes: AppRoute[] = [
  {
    kind: 'page',
    path: '/dashboard',
    title: '工作台',
    icon: <DashboardOutlined />,
    component: DashboardPage,
    roles: allRoles,
  },
  {
    kind: 'page',
    path: '/profile',
    title: '个人中心',
    component: ProfilePage,
    roles: allRoles,
    hidden: true,
  },
  {
    kind: 'group',
    key: 'menu:permit-application',
    title: '作业申请',
    icon: <FileTextOutlined />,
    children: [
      {
        kind: 'page',
        path: '/permits/mine',
        icon: <FileTextOutlined />,
        title: '我的申请',
        component: MyPermitsPage,
        roles: ['WORKER'],
      },
      {
        kind: 'page',
        path: '/permits/create',
        icon: <PlusCircleOutlined />,
        title: '新建申请',
        component: PermitCreatePage,
        roles: ['WORKER'],
      },
    ],
  },
  {
    kind: 'page',
    path: '/hazards/tasks',
    icon: <ToolOutlined />,
    title: '我的整改',
    component: MyRectificationTasksPage,
    roles: ['WORKER'],
  },
  {
    kind: 'group',
    key: 'menu:permit-approval',
    title: '作业审批',
    icon: <AuditOutlined />,
    children: [
      {
        kind: 'page',
        path: '/permits/pending',
        icon: <AuditOutlined />,
        title: '待审批',
        component: PendingPermitsPage,
        roles: ['APPROVER'],
      },
      {
        kind: 'page',
        path: '/permits/approvals',
        icon: <HistoryOutlined />,
        title: '审批历史',
        component: MyApprovalsPage,
        roles: ['APPROVER'],
      },
    ],
  },
  {
    kind: 'page',
    path: '/permits/monitor',
    icon: <MonitorOutlined />,
    title: '作业监管',
    component: PermitMonitorPage,
    roles: ['SAFETY_MANAGER'],
  },
  {
    kind: 'group',
    key: 'menu:hazard-management',
    title: '隐患治理',
    icon: <WarningOutlined />,
    children: [
      {
        kind: 'page',
        path: '/hazards',
        icon: <WarningOutlined />,
        title: '隐患管理',
        component: HazardsPage,
        roles: ['SAFETY_MANAGER'],
      },
      {
        kind: 'page',
        path: '/hazards/review',
        icon: <CheckCircleOutlined />,
        title: '整改复查',
        component: HazardReviewPage,
        roles: ['SAFETY_MANAGER'],
      },
    ],
  },
  {
    kind: 'group',
    key: 'menu:basic-data',
    title: '基础数据',
    icon: <TagsOutlined />,
    children: [
      {
        kind: 'page',
        path: '/basic-data/types',
        icon: <TagsOutlined />,
        title: '作业类别',
        component: WorkTypesPage,
        roles: ['SAFETY_MANAGER'],
      },
      {
        kind: 'page',
        path: '/basic-data/locations',
        icon: <EnvironmentOutlined />,
        title: '作业地点',
        component: WorkLocationsPage,
        roles: ['SAFETY_MANAGER'],
      },
    ],
  },
  {
    kind: 'page',
    path: '/statistics',
    icon: <BarChartOutlined />,
    title: '统计分析',
    component: StatisticsPage,
    roles: ['SAFETY_MANAGER'],
  },
  {
    kind: 'page',
    path: '/users',
    icon: <TeamOutlined />,
    title: '用户管理',
    component: UsersPage,
    roles: ['ADMIN'],
  },
  {
    kind: 'page',
    path: '/roles',
    icon: <SafetyCertificateOutlined />,
    title: '角色查看',
    component: RolesPage,
    roles: ['ADMIN'],
  },
  {
    kind: 'page',
    path: '/permits/:id',
    title: '作业详情',
    component: PermitDetailPage,
    roles: ['WORKER', 'APPROVER', 'SAFETY_MANAGER'],
    activeMenuByRole: {
      WORKER: '/permits/mine',
      APPROVER: '/permits/pending',
      SAFETY_MANAGER: '/permits/monitor',
    },
    hidden: true,
  },
  {
    kind: 'page',
    path: '/hazards/:id',
    title: '隐患详情',
    component: HazardDetailPage,
    roles: ['WORKER', 'APPROVER', 'SAFETY_MANAGER'],
    activeMenuByRole: {
      WORKER: '/hazards/tasks',
      APPROVER: '/permits/approvals',
      SAFETY_MANAGER: '/hazards',
    },
    hidden: true,
  },
];

// 展平页面配置供路由注册与路径匹配使用。
export const pageRoutes: PageRoute[] = appRoutes.flatMap((route) =>
  route.kind === 'group' ? route.children : [route],
);
