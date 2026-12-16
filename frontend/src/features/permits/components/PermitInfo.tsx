import { Descriptions, Typography } from 'antd';
import type { Permit } from '../types';
import { formatPermitTime } from '../permit-status';

export function PermitInfo({ permit: p }: { permit: Permit }) {
  return (
    <>
      <Descriptions
        column={{ xs: 1, sm: 2 }}
        items={[
          { key: 'applicant', label: '申请人', children: p.applicantName },
          { key: 'type', label: '作业类别', children: p.workTypeName },
          { key: 'location', label: '地点', children: p.locationName },
          {
            key: 'start',
            label: '计划开始',
            children: formatPermitTime(p.plannedStartAt),
          },
          {
            key: 'end',
            label: '计划结束',
            children: formatPermitTime(p.plannedEndAt),
          },
          {
            key: 'created',
            label: '创建时间',
            children: formatPermitTime(p.createdAt),
          },
          {
            key: 'submitted',
            label: '最近提交时间',
            children: formatPermitTime(p.submittedAt),
          },
        ]}
      />
      {[
        ['作业说明', p.description],
        ['安全措施', p.safetyMeasures],
      ].map(([label, value]) => (
        <div key={label}>
          <Typography.Title level={5}>{label}</Typography.Title>
          <Typography.Paragraph
            style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {value}
          </Typography.Paragraph>
        </div>
      ))}
    </>
  );
}
