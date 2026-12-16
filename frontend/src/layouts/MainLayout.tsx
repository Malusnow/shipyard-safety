import { useState } from 'react';
import { Layout } from 'antd';
import { Outlet, useNavigate, useOutletContext } from 'react-router';
import { queryClient } from '../app/query-client';
import type { CurrentUser } from '../features/auth/types';
import { useAuthStore } from '../stores/auth.store';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function MainLayout() {
  const user = useOutletContext<CurrentUser>();
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  // 清理当前会话并返回登录页。
  function logout() {
    void queryClient.cancelQueries();
    queryClient.clear();
    useAuthStore.getState().setToken(null);
    void navigate('/login', { replace: true });
  }

  return (
    <Layout className="dashboard">
      <Header
        realName={user.realName}
        roleName={user.roleName}
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        onLogout={logout}
      />
      <Layout className="dashboard-body">
        <Sidebar role={user.roleCode} collapsed={collapsed} />
        <Layout.Content className="dashboard-content">
          <Outlet context={user} />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
