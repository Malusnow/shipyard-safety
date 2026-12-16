import { useState } from 'react';
import { Layout, Menu } from 'antd';
import type { MenuProps } from 'antd';
import { matchRoutes, useLocation, useNavigate } from 'react-router';
import { appRoutes, pageRoutes } from '../app/routes.config';
import type { CurrentUser } from '../features/auth/types';

interface SidebarProps {
  role: CurrentUser['roleCode'];
  collapsed: boolean;
}

export function Sidebar({ role, collapsed }: SidebarProps) {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const items: NonNullable<MenuProps['items']> = [];
  const visiblePaths: string[] = [];
  const groups: { key: string; paths: string[] }[] = [];

  // 按角色生成可见菜单及分组。
  for (const route of appRoutes) {
    if (route.kind === 'group') {
      const children = route.children.filter(
        (child) => !child.hidden && child.roles.includes(role),
      );
      if (children.length === 0) continue;
      const paths = children.map((child) => child.path);
      visiblePaths.push(...paths);
      groups.push({ key: route.key, paths });
      items.push({
        key: route.key,
        label: route.title,
        icon: route.icon,
        children: children.map((child) => ({
          key: child.path,
          label: child.title,
          icon: child.icon,
        })),
      });
    } else if (!route.hidden && route.roles.includes(role)) {
      visiblePaths.push(route.path);
      items.push({ key: route.path, label: route.title, icon: route.icon });
    }
  }

  // 根据当前路由与详情来源定位菜单。
  const matchedRoute = matchRoutes(pageRoutes, pathname)?.[0].route;
  const source: unknown = state?.permitFrom;
  const sourceRoute = typeof source === 'string'
    ? pageRoutes.find((route) => route.path === source && !route.hidden && route.roles.includes(role))
    : undefined;
  const permitSource = matchedRoute?.path === '/permits/:id' && sourceRoute?.path.startsWith('/permits/')
    ? sourceRoute.path
    : undefined;
  const hazardSource: unknown = state?.hazardFrom;
  const hazardMenu = matchedRoute?.path === '/hazards/:id' &&
    typeof hazardSource === 'string' &&
    ['/hazards', '/hazards/review', '/hazards/tasks'].includes(hazardSource) &&
    visiblePaths.includes(hazardSource) ? hazardSource : undefined;
  const activePath = matchedRoute?.roles.includes(role)
    ? matchedRoute.hidden
      ? hazardMenu ?? permitSource ?? matchedRoute.activeMenuByRole?.[role]
      : matchedRoute.path
    : undefined;
  const selectedKeys = activePath && visiblePaths.includes(activePath)
    ? [activePath]
    : [];
  const activeGroup = groups.find((group) => group.paths.includes(selectedKeys[0]));

  const [expansion, setExpansion] = useState({
    pathname,
    role,
    collapsed,
    keys: activeGroup ? [activeGroup.key] : [],
  });

  // 管理菜单分组的自动展开与手动收起。
  let openKeys = expansion.keys;
  if (
    expansion.pathname !== pathname ||
    expansion.role !== role ||
    expansion.collapsed !== collapsed
  ) {
    openKeys = expansion.role === role
      ? expansion.keys.filter((key) => groups.some((group) => group.key === key))
      : [];
    if (activeGroup && !openKeys.includes(activeGroup.key)) {
      openKeys = [...openKeys, activeGroup.key];
    }
    setExpansion({ pathname, role, collapsed, keys: openKeys });
  }

  return (
    <Layout.Sider
      className="dashboard-sidebar"
      theme="light"
      width={220}
      collapsedWidth={64}
      collapsed={collapsed}
      trigger={null}
    >
      <nav aria-label="业务菜单">
        <Menu
          mode="inline"
          selectedKeys={selectedKeys}
          openKeys={collapsed ? undefined : openKeys}
          onOpenChange={(keys) => {
            if (!collapsed) setExpansion({ pathname, role, collapsed, keys });
          }}
          items={items}
          onClick={({ key }) => void navigate(key)}
        />
      </nav>
    </Layout.Sider>
  );
}
