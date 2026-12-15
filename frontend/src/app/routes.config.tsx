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
import { UsersPage } from '../features/users/pages/UsersPage';
import { RolesPage } from '../features/users/pages/RolesPage';
import { HomePage } from '../features/auth/pages/HomePage';
import type { CurrentUser } from '../features/auth/types';
import { PagePlaceholder } from '../shared/components/PagePlaceholder';

interface AppRoute {
  path: string;
  title: string;
  component: ComponentType<{ title: string }>;
  roles: CurrentUser['roleCode'][];
  hidden?: boolean;
  icon?: ReactNode;
}

const allRoles: CurrentUser['roleCode'][] = [
  'WORKER',
  'APPROVER',
  'SAFETY_MANAGER',
  'ADMIN',
];

export const appRoutes: AppRoute[] = [
  {
    path: '/dashboard',
    title: '工作台',
    icon: <DashboardOutlined />,
    component: HomePage,
    roles: allRoles,
  },
  {
    path: '/profile',
    title: '个人中心',
    component: PagePlaceholder,
    roles: allRoles,
    hidden: true,
  },
  {
    path: '/permits/mine',
    icon: <FileTextOutlined />,
    title: '我的申请',
    component: PagePlaceholder,
    roles: ['WORKER'],
  },
  {
    path: '/permits/create',
    icon: <PlusCircleOutlined />,
    title: '新建申请',
    component: PagePlaceholder,
    roles: ['WORKER'],
  },
  {
    path: '/hazards/tasks',
    icon: <ToolOutlined />,
    title: '我的整改',
    component: PagePlaceholder,
    roles: ['WORKER'],
  },
  {
    path: '/permits/pending',
    icon: <AuditOutlined />,
    title: '待审批',
    component: PagePlaceholder,
    roles: ['APPROVER'],
  },
  {
    path: '/permits/approvals',
    icon: <HistoryOutlined />,
    title: '审批历史',
    component: PagePlaceholder,
    roles: ['APPROVER'],
  },
  {
    path: '/permits/monitor',
    icon: <MonitorOutlined />,
    title: '作业监管',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/hazards',
    icon: <WarningOutlined />,
    title: '隐患管理',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/hazards/review',
    icon: <CheckCircleOutlined />,
    title: '整改复查',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/basic-data/types',
    icon: <TagsOutlined />,
    title: '作业类别',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/basic-data/locations',
    icon: <EnvironmentOutlined />,
    title: '作业地点',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/statistics',
    icon: <BarChartOutlined />,
    title: '统计分析',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/users',
    icon: <TeamOutlined />,
    title: '用户管理',
    component: UsersPage,
    roles: ['ADMIN'],
  },
  {
    path: '/roles',
    icon: <SafetyCertificateOutlined />,
    title: '角色查看',
    component: RolesPage,
    roles: ['ADMIN'],
  },
  {
    path: '/permits/:id',
    title: '作业详情',
    component: PagePlaceholder,
    roles: ['WORKER', 'APPROVER', 'SAFETY_MANAGER'],
    hidden: true,
  },
  {
    path: '/hazards/:id',
    title: '隐患详情',
    component: PagePlaceholder,
    roles: ['WORKER', 'APPROVER', 'SAFETY_MANAGER'],
    hidden: true,
  },
];
