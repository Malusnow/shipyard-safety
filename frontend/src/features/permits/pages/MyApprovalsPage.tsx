import { useState } from 'react';
import { Alert, Button, Card, Space, Table, Typography } from 'antd';
import { useNavigate } from 'react-router';
import { useMyApprovalsQuery } from '../hooks/useMyApprovalsQuery';
import { ApprovalFilterForm } from '../components/ApprovalFilterForm';
import { getApprovalColumns } from '../approval-columns';
import type { ApprovalParams } from '../types';

export function MyApprovalsPage({ title }: { title: string }) {
  const navigate = useNavigate();
  const [params, setParams] = useState<ApprovalParams>({
    page: 1,
    pageSize: 20,
  });
  const query = useMyApprovalsQuery(params);

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={2}>{title}</Typography.Title>
      <Card>
        <ApprovalFilterForm
          onSearch={(result) =>
            setParams({ page: 1, pageSize: params.pageSize, result })
          }
        />
      </Card>
      <Card>
        {query.error && (
          <Alert
            type="error"
            title={query.error.message}
            action={<Button onClick={() => void query.refetch()}>重试</Button>}
          />
        )}
        <Table
          rowKey="id"
          dataSource={query.data?.items}
          loading={query.isFetching}
          columns={getApprovalColumns(
            (id) =>
              void navigate(`/permits/${id}`, {
                state: { permitFrom: '/permits/approvals' },
              }),
          )}
          scroll={{ x: 900 }}
          pagination={{
            current: params.page,
            pageSize: params.pageSize,
            total: query.data?.total,
            showSizeChanger: true,
            pageSizeOptions: [20, 50, 100],
            showTotal: (n) => `共 ${n} 条`,
            onChange: (page, pageSize) =>
              setParams({
                ...params,
                page: pageSize === params.pageSize ? page : 1,
                pageSize,
              }),
          }}
        />
      </Card>
    </Space>
  );
}
