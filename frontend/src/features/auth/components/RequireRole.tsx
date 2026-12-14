import type { PropsWithChildren } from 'react';
import { Button, Result } from 'antd';
import { Link, useOutletContext } from 'react-router';
import type { CurrentUser } from '../types';

export function RequireRole({
  roles,
  children,
}: PropsWithChildren<{ roles: CurrentUser['roleCode'][] }>) {
  const user = useOutletContext<CurrentUser>();
  if (!roles.includes(user.roleCode)) {
    return (
      <Result
        status="403"
        title="403"
        subTitle="您无权访问此页面"
        extra={
          <Link to="/dashboard">
            <Button type="primary">返回工作台</Button>
          </Link>
        }
      />
    );
  }
  return children;
}
