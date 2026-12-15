import {
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Layout, Tag } from 'antd';
import { Link } from 'react-router';

interface HeaderProps {
  realName: string;
  roleName: string;
  collapsed: boolean;
  onToggle: () => void;
  onLogout: () => void;
}

export function Header({
  realName,
  roleName,
  collapsed,
  onToggle,
  onLogout,
}: HeaderProps) {
  return (
    <Layout.Header className="dashboard-header">
      <div className="dashboard-brand">
        <Button
          className="sidebar-toggle"
          type="text"
          icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
          aria-expanded={!collapsed}
          onClick={onToggle}
        />
        <SafetyCertificateOutlined />
        <span>船厂安全管理系统</span>
      </div>
      <div className="header-actions">
        <Link to="/profile" className="header-user">
          <UserOutlined />
          {realName}
        </Link>
        <Tag>{roleName}</Tag>
        <Button icon={<LogoutOutlined />} onClick={onLogout}>
          退出登录
        </Button>
      </div>
    </Layout.Header>
  );
}
