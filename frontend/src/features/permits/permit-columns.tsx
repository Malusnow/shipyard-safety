import { Button, Space, Tag } from 'antd';
import type { TableColumnsType } from 'antd';
import type { Permit } from './types';
import { formatPermitTime, permitStatuses } from './permit-status';

export function getPermitColumns(
  onView: (permit: Permit) => void,
  pendingOnly = false,
  showActualTimes = false,
): TableColumnsType<Permit> {
  return [
    { title: '编号', dataIndex: 'id', width: 80 },
    {
      title: '标题',
      dataIndex: 'title',
      render: (title: string, p) => (
        <Button type="link" onClick={() => onView(p)}>
          {title}
        </Button>
      ),
    },
    { title: '申请人', dataIndex: 'applicantName' },
    { title: '类别', dataIndex: 'workTypeName' },
    { title: '地点', dataIndex: 'locationName' },
    {
      title: '计划时间（上海）',
      render: (_, p) => (
        <>
          {formatPermitTime(p.plannedStartAt)}
          <br />
          {formatPermitTime(p.plannedEndAt)}
        </>
      ),
    },
    {
      title: '状态',
      render: (_, p) => (
        <Space wrap>
          <Tag color={permitStatuses[p.status].color}>
            {permitStatuses[p.status].label}
          </Tag>
          {p.expired && <Tag color="error">已过期</Tag>}
        </Space>
      ),
    },
    ...(showActualTimes
      ? [
          {
            title: '实际开始时间（上海）',
            dataIndex: 'actualStartAt',
            render: (v: string | null) => (v ? formatPermitTime(v) : '—'),
          },
          {
            title: '实际结束时间（上海）',
            dataIndex: 'actualEndAt',
            render: (v: string | null) => (v ? formatPermitTime(v) : '—'),
          },
        ]
      : []),
    {
      title: '最近提交时间',
      dataIndex: 'submittedAt',
      render: formatPermitTime,
    },
    {
      title: '操作',
      render: (_, p) => (
        <Button type="link" onClick={() => onView(p)}>
          {pendingOnly ? '查看并审批' : '查看详情'}
        </Button>
      ),
    },
  ];
}
