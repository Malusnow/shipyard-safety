import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { App, Button, Card, Descriptions, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { useOutletContext } from 'react-router';
import { useAuthStore } from '../../../stores/auth.store';
import { changePassword } from '../api/auth.api';
import { ChangePasswordModal } from '../components/ChangePasswordModal';
import type { CurrentUser } from '../types';

export function ProfilePage() {
  const user = useOutletContext<CurrentUser>();
  const token = useAuthStore((state) => state.token);
  const [open, setOpen] = useState(false);
  const { message } = App.useApp();
  const mutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      if (useAuthStore.getState().token !== token) return;
      setOpen(false);
      void message.success('密码修改成功');
    },
  });

  return (
    <>
      <Typography.Title level={2}>个人中心</Typography.Title>
      <Card
        title="个人信息"
        extra={
          <Button
            onClick={() => {
              mutation.reset();
              setOpen(true);
            }}
          >
            修改密码
          </Button>
        }
      >
        <Descriptions
          column={{ xs: 1, sm: 2 }}
          items={[
            { key: 'name', label: '姓名', children: user.realName },
            { key: 'employeeNo', label: '工号', children: user.employeeNo },
            { key: 'role', label: '角色', children: user.roleName },
            {
              key: 'status',
              label: '账号状态',
              children: (
                <Tag color={user.status === 1 ? 'green' : 'default'}>
                  {user.status === 1 ? '启用' : '停用'}
                </Tag>
              ),
            },
            {
              key: 'createdAt',
              label: '创建时间',
              children: dayjs(user.createdAt)
                .utcOffset(480)
                .format('YYYY-MM-DD HH:mm:ss'),
            },
          ]}
        />
      </Card>
      {open && (
        <ChangePasswordModal
          pending={mutation.isPending}
          error={mutation.error}
          onCancel={() => setOpen(false)}
          onSubmit={(input) => {
            if (!mutation.isPending) mutation.mutate(input);
          }}
        />
      )}
    </>
  );
}
