import { Alert, Button, Table, Tag } from 'antd';
import type { PageResult } from '../../permits/types';
import { formatPermitTime } from '../../permits/permit-status';
import { hazardSources, hazardStatuses } from '../hazard-status';
import type { Hazard, HazardParams } from '../types';

export function HazardTable({
  data,
  loading,
  error,
  params,
  onRetry,
  onChange,
  onView,
}: {
  data: PageResult<Hazard> | undefined;
  loading: boolean;
  error: Error | null;
  params: HazardParams;
  onRetry: () => void;
  onChange: (params: HazardParams) => void;
  onView: (hazard: Hazard) => void;
}) {
  return (
    <>
      {error && (
        <Alert
          type="error"
          title={error.message}
          action={<Button onClick={onRetry}>重试</Button>}
        />
      )}
      <Table<Hazard>
        rowKey="id"
        dataSource={data?.items}
        loading={loading}
        scroll={{ x: 1400 }}
        pagination={{
          current: params.page,
          pageSize: params.pageSize,
          total: data?.total,
          showSizeChanger: true,
          pageSizeOptions: [20, 50, 100],
          onChange: (page, pageSize) =>
            onChange({
              ...params,
              page: pageSize === params.pageSize ? page : 1,
              pageSize,
            }),
        }}
        columns={[
          { title: '标题', dataIndex: 'title' },
          {
            title: '等级',
            render: (_, h) => (
              <Tag color={h.severity === 'MAJOR' ? 'red' : 'default'}>
                {h.severity === 'MAJOR' ? '重大' : '一般'}
              </Tag>
            ),
          },
          { title: '状态', render: (_, h) => hazardStatuses[h.status] },
          { title: '来源', render: (_, h) => hazardSources[h.source] },
          {
            title: '关联作业',
            render: (_, h) => `#${h.permitId} ${h.permitTitle}`,
          },
          { title: '地点', dataIndex: 'locationName' },
          {
            title: '登记人',
            render: (_, h) => `${h.reporterName}（${h.reporterEmployeeNo}）`,
          },
          {
            title: '责任人',
            render: (_, h) =>
              h.assigneeId === null
                ? '未分配'
                : `${h.assigneeName}（${h.assigneeEmployeeNo}）`,
          },
          {
            title: '登记时间',
            dataIndex: 'createdAt',
            render: formatPermitTime,
          },
          {
            title: '操作',
            render: (_, h) => (
              <Button type="link" onClick={() => onView(h)}>
                查看详情
              </Button>
            ),
          },
        ]}
      />
    </>
  );
}
