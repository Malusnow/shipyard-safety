import { Table, Tag } from 'antd';
import type { PermitHazard } from '../types';
import { formatPermitTime } from '../permit-status';
const statuses = {
  UNASSIGNED: '待分配',
  PENDING_RECTIFICATION: '待整改',
  PENDING_REINSPECTION: '待复查',
  CLOSED: '已关闭',
};
const sources = {
  APPROVAL: '作业前检查',
  WORK_PATROL: '作业中巡查',
  ROUTINE_PATROL: '日常巡查',
};
export function PermitHazards({ hazards }: { hazards: PermitHazard[] }) {
  return (
    <Table
      rowKey="id"
      dataSource={hazards}
      pagination={false}
      scroll={{ x: 1000 }}
      expandable={{
        expandedRowRender: (h) => (
          <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {h.description}
          </div>
        ),
      }}
      columns={[
        { title: '标题', dataIndex: 'title' },
        {
          title: '等级',
          dataIndex: 'severity',
          render: (v: PermitHazard['severity']) => (
            <Tag color={v === 'MAJOR' ? 'red' : 'default'}>
              {v === 'MAJOR' ? '重大' : '一般'}
            </Tag>
          ),
        },
        {
          title: '来源',
          dataIndex: 'source',
          render: (v: PermitHazard['source']) => sources[v],
        },
        {
          title: '状态',
          dataIndex: 'status',
          render: (v: PermitHazard['status']) => statuses[v],
        },
        { title: '登记人', dataIndex: 'reporterName' },
        {
          title: '责任人',
          dataIndex: 'assigneeName',
          render: (v: string | null) => v ?? '未分配',
        },
        { title: '登记时间', dataIndex: 'createdAt', render: formatPermitTime },
        {
          title: '关闭时间',
          dataIndex: 'closedAt',
          render: (v: string | null) => (v ? formatPermitTime(v) : '—'),
        },
      ]}
    />
  );
}
