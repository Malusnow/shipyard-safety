import type { ComponentType } from 'react';
import { HomePage } from '../features/auth/pages/HomePage';
import type { CurrentUser } from '../features/auth/types';
import { PagePlaceholder } from '../shared/components/PagePlaceholder';

interface AppRoute {
  path: string;
  title: string;
  component: ComponentType<{ title: string }>;
  roles: CurrentUser['roleCode'][];
  hidden?: boolean;
}

const allRoles: CurrentUser['roleCode'][] = [
  'WORKER',
  'APPROVER',
  'SAFETY_MANAGER',
  'ADMIN',
];

export const appRoutes: AppRoute[] = [
  { path: '/dashboard', title: '工作台', component: HomePage, roles: allRoles },
  {
    path: '/profile',
    title: '个人中心',
    component: PagePlaceholder,
    roles: allRoles,
    hidden: true,
  },
  {
    path: '/permits/mine',
    title: '我的申请',
    component: PagePlaceholder,
    roles: ['WORKER'],
  },
  {
    path: '/permits/create',
    title: '新建申请',
    component: PagePlaceholder,
    roles: ['WORKER'],
  },
  {
    path: '/hazards/tasks',
    title: '我的整改',
    component: PagePlaceholder,
    roles: ['WORKER'],
  },
  {
    path: '/permits/pending',
    title: '待审批',
    component: PagePlaceholder,
    roles: ['APPROVER'],
  },
  {
    path: '/permits/approvals',
    title: '审批历史',
    component: PagePlaceholder,
    roles: ['APPROVER'],
  },
  {
    path: '/permits/monitor',
    title: '作业监管',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/hazards',
    title: '隐患管理',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/hazards/review',
    title: '整改复查',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/basic-data/types',
    title: '作业类别',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/basic-data/locations',
    title: '作业地点',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/statistics',
    title: '统计分析',
    component: PagePlaceholder,
    roles: ['SAFETY_MANAGER'],
  },
  {
    path: '/users',
    title: '用户管理',
    component: PagePlaceholder,
    roles: ['ADMIN'],
  },
  {
    path: '/roles',
    title: '角色查看',
    component: PagePlaceholder,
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
