import { Descriptions, Empty, Space, Card } from 'antd';
import { formatPermitTime } from '../../permits/permit-status';
import type { HazardDetail } from '../types';
export function HazardHistory({
  attempts,
}: {
  attempts: HazardDetail['attempts'];
}) {
  if (!attempts.length) return <Empty description="暂无整改复查记录" />;
  return (
    <Space orientation="vertical" style={{ width: '100%' }}>
      {attempts.map(({ rectification: r, reinspection: i }) => (
        <Card key={r.id} size="small" title={`整改记录 #${r.id}`}>
          <Descriptions
            column={1}
            styles={{
              content: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
            }}
            items={[
              {
                key: 'person',
                label: '整改人',
                children: `${r.rectifierName}（${r.rectifierEmployeeNo}）`,
              },
              {
                key: 'time',
                label: '提交时间',
                children: formatPermitTime(r.createdAt),
              },
              { key: 'content', label: '整改措施及结果', children: r.content },
              ...(i
                ? [
                    {
                      key: 'inspector',
                      label: '复查人',
                      children: `${i.inspectorName}（${i.inspectorEmployeeNo}）`,
                    },
                    {
                      key: 'inspectedAt',
                      label: '复查时间',
                      children: formatPermitTime(i.createdAt),
                    },
                    {
                      key: 'result',
                      label: '复查结果',
                      children: i.result === 'PASSED' ? '通过' : '不通过',
                    },
                    { key: 'opinion', label: '复查意见', children: i.opinion },
                  ]
                : [{ key: 'result', label: '复查结果', children: '尚未复查' }]),
            ]}
          />
        </Card>
      ))}
    </Space>
  );
}
