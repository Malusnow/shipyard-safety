import { Layout, Menu } from 'antd';
import { useLocation, useNavigate } from 'react-router';
import { appRoutes } from '../app/routes.config';
import type { CurrentUser } from '../features/auth/types';

interface SidebarProps {
  role: CurrentUser['roleCode'];
  collapsed: boolean;
}

export function Sidebar({ role, collapsed }: SidebarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const menuRoutes = appRoutes.filter(
    (route) => !route.hidden && route.roles.includes(role),
  );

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
          selectedKeys={menuRoutes
            .filter((route) => route.path === pathname)
            .map((route) => route.path)}
          items={menuRoutes.map((route) => ({
            key: route.path,
            label: route.title,
            icon: route.icon,
          }))}
          onClick={({ key }) => void navigate(key)}
        />
      </nav>
    </Layout.Sider>
  );
}
