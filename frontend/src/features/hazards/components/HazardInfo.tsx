import { Descriptions } from 'antd';
import { formatPermitTime, permitStatuses } from '../../permits/permit-status';
import type { HazardDetail } from '../types';
import { hazardSources } from '../hazard-status';

export function HazardInfo({ data }: { data: HazardDetail }) {
  const h = data.hazard;

  return (
    <Descriptions
      column={{ xs: 1, md: 2 }}
      items={[
        {
          key: 'description',
          label: '隐患描述',
          span: 2,
          children: (
            <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {h.description}
            </div>
          ),
        },
        {
          key: 'severity',
          label: '等级',
          children: h.severity === 'MAJOR' ? '重大' : '一般',
        },
        { key: 'source', label: '来源', children: hazardSources[h.source] },
        {
          key: 'permit',
          label: '关联作业',
          children: `#${data.permitContext.id} ${data.permitContext.title}`,
        },
        {
          key: 'permitStatus',
          label: '作业状态',
          children: permitStatuses[data.permitContext.status].label,
        },
        {
          key: 'location',
          label: '地点',
          children: data.permitContext.locationName,
        },
        {
          key: 'reporter',
          label: '登记人',
          children: `${h.reporterName}（${h.reporterEmployeeNo}）`,
        },
        {
          key: 'created',
          label: '登记时间',
          children: formatPermitTime(h.createdAt),
        },
        {
          key: 'closed',
          label: '关闭时间',
          children: h.closedAt ? formatPermitTime(h.closedAt) : '—',
        },
        {
          key: 'assignee',
          label: '当前责任人',
          children:
            h.assigneeId === null
              ? '未分配'
              : `${h.assigneeName}（${h.assigneeEmployeeNo}）`,
        },
        {
          key: 'assignedBy',
          label: '最近分配人',
          children:
            h.assignedBy === null
              ? '—'
              : `${h.assignedByName}（${h.assignedByEmployeeNo}）`,
        },
        {
          key: 'assignedAt',
          label: '最近分配时间',
          children: h.assignedAt ? formatPermitTime(h.assignedAt) : '—',
        },
      ]}
    />
  );
}
