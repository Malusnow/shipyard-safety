import { Card, Descriptions, Typography } from 'antd';
import { useOutletContext } from 'react-router';
import type { CurrentUser } from '../types';

export function HomePage() {
  const user = useOutletContext<CurrentUser>();

  return (
    <>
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
      <Typography.Paragraph className="dashboard-placeholder" type="secondary">
        业务功能将在后续开发中接入。
      </Typography.Paragraph>
    </>
  );
}
