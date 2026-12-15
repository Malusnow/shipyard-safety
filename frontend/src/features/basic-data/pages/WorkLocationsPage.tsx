import { useState } from 'react';
import { Alert, App, Button, Card, Flex, Space, Table, Typography } from 'antd';
import { WorkLocationFilterForm } from '../components/WorkLocationFilterForm';
import { WorkLocationFormModal } from '../components/WorkLocationFormModal';
import { useWorkLocationsQuery } from '../hooks/useWorkLocationsQuery';
import { useWorkLocationMutations } from '../hooks/useWorkLocationMutations';
import { getWorkLocationColumns } from '../work-location-columns';
import type { BasicItem, BasicDataParams } from '../types';

type Dialog =
  { type: 'closed' } | { type: 'create' } | { type: 'edit'; item: BasicItem };

export function WorkLocationsPage({ title }: { title: string }) {
  const { modal } = App.useApp();
  const [params, setParams] = useState<BasicDataParams>({
    page: 1,
    pageSize: 20,
  });
  const [dialog, setDialog] = useState<Dialog>({ type: 'closed' });
  const listQuery = useWorkLocationsQuery(params);
  const { writeMutation, statusMutation, deleteMutation } =
    useWorkLocationMutations(() => setDialog({ type: 'closed' }));

  function openDialog(next: Dialog) {
    writeMutation.reset();
    setDialog(next);
  }

  function changeStatus(item: BasicItem) {
    const status = item.status === 1 ? 0 : 1;
    const action = status === 1 ? '启用' : '停用';
    modal.confirm({
      centered: true,
      title: `确认${action}作业地点？`,
      content: item.name,
      okText: action,
      cancelText: '取消',
      okButtonProps: { danger: status === 0 },
      onOk: () => statusMutation.mutate({ id: item.id, status }),
    });
  }

  function deleteItem(item: BasicItem) {
    modal.confirm({
      centered: true,
      title: '确认删除作业地点？',
      content: `删除“${item.name}”后无法恢复。已被引用的数据不能删除，可改为停用。`,
      okText: '删除',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: () => deleteMutation.mutate(item.id),
    });
  }

  const columns = getWorkLocationColumns({
    pendingStatusId: statusMutation.isPending
      ? statusMutation.variables.id
      : undefined,
    pendingDeleteId: deleteMutation.isPending
      ? deleteMutation.variables
      : undefined,
    onEdit: (item) => openDialog({ type: 'edit', item }),
    onChangeStatus: changeStatus,
    onDelete: deleteItem,
  });

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Flex justify="space-between" align="center" gap={16} wrap>
        <Typography.Title level={2} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        <Button type="primary" onClick={() => openDialog({ type: 'create' })}>
          新建作业地点
        </Button>
      </Flex>
      <Card>
        <WorkLocationFilterForm
          onSearch={(values) =>
            setParams({
              page: 1,
              pageSize: params.pageSize,
              keyword: values.keyword?.trim() || undefined,
              status: values.status,
            })
          }
          onReset={() => setParams({ page: 1, pageSize: params.pageSize })}
        />
      </Card>
      <Card>
        {listQuery.isError && (
          <Alert
            type="error"
            showIcon
            title={listQuery.error.message}
            style={{ marginBottom: 16 }}
            action={
              <Button onClick={() => void listQuery.refetch()}>重试</Button>
            }
          />
        )}
        <Table<BasicItem>
          rowKey="id"
          columns={columns}
          dataSource={listQuery.data?.items}
          loading={listQuery.isFetching}
          scroll={{ x: 900 }}
          pagination={{
            current: params.page,
            pageSize: params.pageSize,
            total: listQuery.data?.total,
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
        <WorkLocationFormModal
          mode="create"
          pending={writeMutation.isPending}
          error={writeMutation.error}
          onCancel={() => setDialog({ type: 'closed' })}
          onSubmit={(input) => writeMutation.mutate({ type: 'create', input })}
        />
      )}
      {dialog.type === 'edit' && (
        <WorkLocationFormModal
          mode="edit"
          item={dialog.item}
          pending={writeMutation.isPending}
          error={writeMutation.error}
          onCancel={() => setDialog({ type: 'closed' })}
          onSubmit={(input) =>
            writeMutation.mutate({ type: 'update', id: dialog.item.id, input })
          }
        />
      )}
    </Space>
  );
}
