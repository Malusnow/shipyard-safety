import { Table } from 'antd';
import type { Approval } from '../types';
import { formatPermitTime } from '../permit-status';

export function ApprovalHistory({ records }: { records: Approval[] }) {
  return (
    <Table
      rowKey="id"
      dataSource={records}
      pagination={false}
      scroll={{ x: 650 }}
      columns={[
        { title: '审批人', dataIndex: 'approverName' },
        {
          title: '结果',
          dataIndex: 'result',
          render: (v: Approval['result']) =>
            v === 'APPROVED' ? '批准' : '退回',
        },
        {
          title: '审批意见',
          dataIndex: 'opinion',
          render: (v: string) => (
            <div
              style={{
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                maxWidth: 600,
              }}
            >
              {v}
            </div>
          ),
        },
        { title: '时间', dataIndex: 'createdAt', render: formatPermitTime },
      ]}
    />
  );
}
