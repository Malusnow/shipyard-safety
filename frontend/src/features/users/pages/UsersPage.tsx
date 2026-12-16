import { useState } from 'react';
import { Alert, App, Button, Card, Flex, Space, Table, Typography } from 'antd';
import { useOutletContext } from 'react-router';
import type { CurrentUser } from '../../auth/types';
import { UserFilterForm } from '../components/UserFilterForm';
import { UserFormModal } from '../components/UserFormModal';
import { ResetPasswordModal } from '../components/ResetPasswordModal';
import { useRolesQuery, useUsersQuery } from '../hooks/useUsersQuery';
import { useUserMutations } from '../hooks/useUserMutations';
import { getUserColumns } from '../user-columns';
import type { User, UsersParams } from '../types';

type Dialog =
  | { type: 'closed' }
  | { type: 'create' }
  | { type: 'edit'; user: User }
  | { type: 'password'; user: User };

export function UsersPage({ title }: { title: string }) {
  const currentUser = useOutletContext<CurrentUser>();
  const { modal } = App.useApp();
  const [params, setParams] = useState<UsersParams>({ page: 1, pageSize: 20 });
  const [dialog, setDialog] = useState<Dialog>({ type: 'closed' });
  const usersQuery = useUsersQuery(params);
  const rolesQuery = useRolesQuery();
  const { writeMutation, passwordMutation, statusMutation } = useUserMutations(
    currentUser.id,
    () => setDialog({ type: 'closed' }),
  );

  function openDialog(next: Dialog) {
    writeMutation.reset();
    passwordMutation.reset();
    setDialog(next);
  }

  function changeStatus(user: User) {
    const status = user.status === 1 ? 0 : 1;
    const action = status === 1 ? '启用' : '停用';
    modal.confirm({
      centered: true,
      title: `确认${action}用户？`,
      content: `${user.employeeNo}（${user.realName}）`,
      okText: action,
      cancelText: '取消',
      okButtonProps: { danger: status === 0 },
      onOk: () => statusMutation.mutate({ id: user.id, status }),
    });
  }

  const columns = getUserColumns({
    currentUserId: currentUser.id,
    rolesReady: rolesQuery.isSuccess,
    pendingStatusId: statusMutation.isPending
      ? statusMutation.variables.id
      : undefined,
    onEdit: (user) => openDialog({ type: 'edit', user }),
    onChangeStatus: changeStatus,
    onResetPassword: (user) => openDialog({ type: 'password', user }),
  });

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Flex justify="space-between" align="center" gap={16} wrap>
        <Typography.Title level={2} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        <Button
          type="primary"
          disabled={!rolesQuery.isSuccess}
          onClick={() => openDialog({ type: 'create' })}
        >
          新建用户
        </Button>
      </Flex>
      {rolesQuery.isError && (
        <Alert
          type="error"
          showIcon
          title={`角色加载失败：${rolesQuery.error.message}`}
          action={
            <Button onClick={() => void rolesQuery.refetch()}>重试</Button>
          }
        />
      )}
      <Card>
        <UserFilterForm
          roles={rolesQuery.data ?? []}
          rolesLoading={rolesQuery.isFetching}
          onSearch={(values) =>
            setParams({
              page: 1,
              pageSize: params.pageSize,
              keyword: values.keyword?.trim() || undefined,
              roleId: values.roleId,
              status: values.status,
            })
          }
          onReset={() => setParams({ page: 1, pageSize: params.pageSize })}
        />
      </Card>
      <Card>
        {usersQuery.isError && (
          <Alert
            type="error"
            showIcon
            title={usersQuery.error.message}
            style={{ marginBottom: 16 }}
            action={
              <Button onClick={() => void usersQuery.refetch()}>重试</Button>
            }
          />
        )}
        <Table<User>
          rowKey="id"
          columns={columns}
          dataSource={usersQuery.data?.items}
          loading={usersQuery.isFetching}
          scroll={{ x: 900 }}
          pagination={{
            current: params.page,
            pageSize: params.pageSize,
            total: usersQuery.data?.total,
            showSizeChanger: true,
            pageSizeOptions: [20, 50, 100],
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, pageSize) =>
              setParams({
                ...params,
                page: pageSize === params.pageSize ? page : 1,
                pageSize,
              }),
          }}
        />
      </Card>
      {dialog.type === 'create' && (
        <UserFormModal
          mode="create"
          roles={rolesQuery.data ?? []}
          currentUserId={currentUser.id}
          pending={writeMutation.isPending}
          error={writeMutation.error}
          onCancel={() => setDialog({ type: 'closed' })}
          onSubmit={(input) => writeMutation.mutate({ type: 'create', input })}
        />
      )}
      {dialog.type === 'edit' && (
        <UserFormModal
          mode="edit"
          user={dialog.user}
          roles={rolesQuery.data ?? []}
          currentUserId={currentUser.id}
          pending={writeMutation.isPending}
          error={writeMutation.error}
          onCancel={() => setDialog({ type: 'closed' })}
          onSubmit={(input) =>
            writeMutation.mutate({ type: 'update', id: dialog.user.id, input })
          }
        />
      )}
      {dialog.type === 'password' && (
        <ResetPasswordModal
          user={dialog.user}
          pending={passwordMutation.isPending}
          error={passwordMutation.error}
          onCancel={() => setDialog({ type: 'closed' })}
          onSubmit={(input) =>
            passwordMutation.mutate({ id: dialog.user.id, input })
          }
        />
      )}
    </Space>
  );
}
