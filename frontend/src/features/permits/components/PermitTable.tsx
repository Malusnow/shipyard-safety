import { Alert, Button, Table } from 'antd';
import { getPermitColumns } from '../permit-columns';
import type { Permit, PermitParams, PageResult } from '../types';

export function PermitTable({
  data,
  loading,
  error,
  params,
  pendingOnly,
  showActualTimes,
  onRetry,
  onChange,
  onView,
}: {
  data: PageResult<Permit> | undefined;
  loading: boolean;
  error: Error | null;
  params: PermitParams;
  pendingOnly?: boolean;
  showActualTimes?: boolean;
  onRetry: () => void;
  onChange: (params: PermitParams) => void;
  onView: (permit: Permit) => void;
}) {

  return (
    <>
      {error && (
        <Alert
          type="error"
          showIcon
          title={error.message}
          action={<Button onClick={onRetry}>重试</Button>}
        />
      )}
      <Table
        rowKey="id"
        columns={getPermitColumns(onView, pendingOnly, showActualTimes)}
        dataSource={data?.items}
        loading={loading}
        scroll={{ x: 1200 }}
        pagination={{
          current: params.page,
          pageSize: params.pageSize,
          total: data?.total,
          showSizeChanger: true,
          pageSizeOptions: [20, 50, 100],
          showTotal: (n) => `共 ${n} 条`,
          onChange: (page, pageSize) =>
            onChange({
              ...params,
              page: pageSize === params.pageSize ? page : 1,
              pageSize,
            }),
        }}
      />
    </>
  );
}
