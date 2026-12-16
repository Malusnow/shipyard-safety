import { Button } from 'antd';
import type { TableColumnsType } from 'antd';
import type { ApprovalRecord } from './types';
import { formatPermitTime } from './permit-status';

export function getApprovalColumns(
  onView: (id: number) => void,
): TableColumnsType<ApprovalRecord> {
  return [
    { title: '申请编号', dataIndex: 'permitId' },
    { title: '申请标题', dataIndex: 'permitTitle' },
    {
      title: '结果',
      dataIndex: 'result',
      render: (v: ApprovalRecord['result']) =>
        v === 'APPROVED' ? '批准' : '退回',
    },
    { title: '意见', dataIndex: 'opinion', ellipsis: true },
    { title: '审批时间', dataIndex: 'createdAt', render: formatPermitTime },
    {
      title: '操作',
      render: (_, a) => (
        <Button type="link" onClick={() => onView(a.permitId)}>
          查看详情
        </Button>
      ),
    },
  ];
}
