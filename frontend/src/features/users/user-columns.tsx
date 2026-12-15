import { Button, Space, Tag } from 'antd';
import type { TableColumnsType } from 'antd';
import type { User } from './types';

interface UserColumnsOptions {
  currentUserId: number;
  rolesReady: boolean;
  pendingStatusId: number | undefined;
  onEdit: (user: User) => void;
  onChangeStatus: (user: User) => void;
  onResetPassword: (user: User) => void;
}

export function getUserColumns({
  currentUserId,
  rolesReady,
  pendingStatusId,
  onEdit,
  onChangeStatus,
  onResetPassword,
}: UserColumnsOptions): TableColumnsType<User> {
  return [
    { title: '工号', dataIndex: 'employeeNo' },
    { title: '姓名', dataIndex: 'realName' },
    { title: '角色', dataIndex: 'roleName' },
    {
      title: '状态',
      dataIndex: 'status',
      render: (status: number) => (
        <Tag color={status === 1 ? 'success' : 'default'}>
          {status === 1 ? '启用' : '停用'}
        </Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      render: (value: string) =>
        new Date(value).toLocaleString('zh-CN', {
          timeZone: 'Asia/Shanghai',
          hour12: false,
        }),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_, user) => (
        <Space>
          <Button
            type="link"
            disabled={!rolesReady}
            onClick={() => onEdit(user)}
          >
            编辑
          </Button>
          <Button
            type="link"
            danger={user.status === 1}
            disabled={
              user.id === currentUserId || pendingStatusId !== undefined
            }
            loading={pendingStatusId === user.id}
            onClick={() => onChangeStatus(user)}
          >
            {user.status === 1 ? '停用' : '启用'}
          </Button>
          <Button type="link" onClick={() => onResetPassword(user)}>
            重置密码
          </Button>
        </Space>
      ),
    },
  ];
}
