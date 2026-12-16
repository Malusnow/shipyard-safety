import { Alert, Button, Card, Space, Table, Typography } from 'antd';
import { useRolesQuery } from '../hooks/useUsersQuery';
import type { Role } from '../types';

export function RolesPage({ title }: { title: string }) {
  const query = useRolesQuery();

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={2} style={{ margin: 0 }}>
        {title}
      </Typography.Title>
      <Card>
        {query.isError && (
          <Alert
            type="error"
            showIcon
            title={query.error.message}
            action={<Button onClick={() => void query.refetch()}>重试</Button>}
          />
        )}
        <Table<Role>
          rowKey="id"
          loading={query.isFetching}
          dataSource={query.data}
          pagination={false}
          scroll={{ x: 600 }}
          columns={[
            { title: '角色名称', dataIndex: 'name' },
            { title: '角色代码', dataIndex: 'code' },
            {
              title: '说明',
              dataIndex: 'description',
              render: (description: string | null) => description ?? '—',
            },
          ]}
        />
      </Card>
    </Space>
  );
}
