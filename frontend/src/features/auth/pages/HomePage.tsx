import { LogoutOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { Button, Card, Descriptions, Layout, Typography } from 'antd';
import { useNavigate, useOutletContext } from 'react-router';
import { queryClient } from '../../../app/query-client';
import { useAuthStore } from '../../../stores/auth.store';
import type { CurrentUser } from '../types';

export function HomePage() {
  const user = useOutletContext<CurrentUser>();
  const navigate = useNavigate();

  function logout() {
    void queryClient.cancelQueries();
    queryClient.clear();
    useAuthStore.getState().setToken(null);
    void navigate('/login', { replace: true });
  }

  return (
    <Layout className="dashboard">
      <Layout.Header className="dashboard-header">
        <div className="dashboard-brand">
          <SafetyCertificateOutlined />
          船厂安全管理系统
        </div>
        <Button icon={<LogoutOutlined />} onClick={logout}>
          退出登录
        </Button>
      </Layout.Header>
      <Layout.Content className="dashboard-content">
        <Typography.Title level={2}>工作台</Typography.Title>
        <Typography.Paragraph type="secondary">
          欢迎，{user.realName}。您已成功登录系统。
        </Typography.Paragraph>
        <Card title="当前账号">
          <Descriptions
            column={1}
            items={[
              { key: 'employeeNo', label: '工号', children: user.employeeNo },
              { key: 'realName', label: '姓名', children: user.realName },
              { key: 'role', label: '角色', children: user.roleName },
            ]}
          />
        </Card>
        <Typography.Paragraph
          className="dashboard-placeholder"
          type="secondary"
        >
          业务功能将在后续开发中接入。
        </Typography.Paragraph>
      </Layout.Content>
    </Layout>
  );
}
