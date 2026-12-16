import {
  LockOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { Navigate, useNavigate } from 'react-router';
import { queryClient } from '../../../app/query-client';
import { useAuthStore } from '../../../stores/auth.store';
import { login } from '../api/auth.api';
import type { LoginInput } from '../types';

export function LoginPage() {
  const token = useAuthStore((state) => state.token);
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: login,
    // 建立登录会话并缓存当前身份。
    onSuccess: async ({ accessToken, user }) => {
      await queryClient.cancelQueries();
      queryClient.clear();
      queryClient.setQueryData(['auth', 'me', accessToken], user);
      useAuthStore.getState().setToken(accessToken);
      void navigate('/dashboard', { replace: true });
    },
  });

  if (token) return <Navigate to="/dashboard" replace />;

  return (
    <main className="login-page">
      <div className="login-container">
        <header className="login-brand">
          <SafetyCertificateOutlined className="brand-icon" />
          <Typography.Title level={1}>船厂安全管理系统</Typography.Title>
          <Typography.Paragraph type="secondary">
            危险作业许可与隐患闭环管理
          </Typography.Paragraph>
        </header>
        <Card className="login-card">
          <Typography.Title level={3}>账号登录</Typography.Title>
          <Typography.Paragraph type="secondary">
            请使用管理员分配的工号和密码
          </Typography.Paragraph>
          <Form<LoginInput>
            layout="vertical"
            requiredMark={false}
            disabled={mutation.isPending}
            onFinish={(values) => mutation.mutate(values)}
          >
            <Form.Item
              name="employeeNo"
              label="工号"
              rules={[
                { required: true, whitespace: true, message: '请输入工号' },
                { max: 32, message: '工号不能超过32字符' },
              ]}
            >
              <Input
                prefix={<UserOutlined />}
                autoComplete="username"
                placeholder="请输入工号"
                size="large"
              />
            </Form.Item>
            <Form.Item
              name="password"
              label="密码"
              rules={[
                { required: true, whitespace: true, message: '请输入密码' },
                { min: 8, message: '密码至少8字符' },
                {
                  validator: (_, value: string | undefined) =>
                    !value || new TextEncoder().encode(value).length <= 72
                      ? Promise.resolve()
                      : Promise.reject(
                          new Error('密码 UTF-8 长度不能超过72字节'),
                        ),
                },
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                autoComplete="current-password"
                placeholder="请输入密码"
                size="large"
              />
            </Form.Item>
            {mutation.isError && (
              <Alert
                className="login-error"
                showIcon
                type="error"
                title={mutation.error.message}
              />
            )}
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={mutation.isPending}
            >
              登录
            </Button>
          </Form>
        </Card>
        <Typography.Paragraph className="login-footer" type="secondary">
          账号由系统管理员统一管理
        </Typography.Paragraph>
      </div>
    </main>
  );
}
