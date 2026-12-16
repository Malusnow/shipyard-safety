import { Button, Form, Input, Select, Space } from 'antd';
import { useWorkTypeOptionsQuery } from '../../basic-data/hooks/useWorkTypesQuery';
import { useWorkLocationOptionsQuery } from '../../basic-data/hooks/useWorkLocationsQuery';
import { permitStatuses } from '../permit-status';
import type { PermitParams } from '../types';

type Filters = Omit<PermitParams, 'page' | 'pageSize'>;

export function PermitFilterForm({
  pendingOnly = false,
  onSearch,
  onReset,
}: {
  pendingOnly?: boolean;
  onSearch: (values: Filters) => void;
  onReset: () => void;
}) {
  const [form] = Form.useForm<Filters>();
  const types = useWorkTypeOptionsQuery();
  const locations = useWorkLocationOptionsQuery();

  return (
    <Form form={form} layout="inline" onFinish={onSearch} style={{ gap: 12 }}>
      <Form.Item name="keyword" label="关键词">
        <Input placeholder="标题或申请人" maxLength={100} allowClear />
      </Form.Item>
      {!pendingOnly && (
        <Form.Item name="status" label="状态">
          <Select
            allowClear
            style={{ width: 130 }}
            options={Object.entries(permitStatuses).map(([value, item]) => ({
              value,
              label: item.label,
            }))}
          />
        </Form.Item>
      )}
      <Form.Item name="workTypeId" label="类别">
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          loading={types.isFetching}
          style={{ width: 160 }}
          options={types.data?.map((v) => ({ value: v.id, label: v.name }))}
        />
      </Form.Item>
      <Form.Item name="locationId" label="地点">
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          loading={locations.isFetching}
          style={{ width: 160 }}
          options={locations.data?.map((v) => ({ value: v.id, label: v.name }))}
        />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit">
          查询
        </Button>
        <Button
          onClick={() => {
            form.resetFields();
            onReset();
          }}
        >
          重置
        </Button>
      </Space>
      {types.isError && (
        <Button danger onClick={() => void types.refetch()}>
          类别加载失败，重试
        </Button>
      )}
      {locations.isError && (
        <Button danger onClick={() => void locations.refetch()}>
          地点加载失败，重试
        </Button>
      )}
    </Form>
  );
}
