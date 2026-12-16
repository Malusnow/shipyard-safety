import { Button, Form, Input, InputNumber, Select, Space } from 'antd';
import { useWorkLocationOptionsQuery } from '../../basic-data/hooks/useWorkLocationsQuery';
import { hazardStatuses } from '../hazard-status';
import type { HazardParams } from '../types';

type Filters = Omit<HazardParams, 'page' | 'pageSize' | 'scope'>;

export function HazardFilterForm({
  defaultStatus,
  filters,
  fixedStatus,
  onSearch,
  onReset,
}: {
  defaultStatus?: HazardParams['status'];
  filters?: Filters;
  fixedStatus?: HazardParams['status'];
  onSearch: (values: Filters) => void;
  onReset: () => void;
}) {
  const [form] = Form.useForm<Filters>();
  const locations = useWorkLocationOptionsQuery();

  return (
    <Form
      form={form}
      layout="inline"
      style={{ gap: 12 }}
      initialValues={filters ?? { status: defaultStatus }}
      onFinish={onSearch}
    >
      <Form.Item name="keyword" label="标题">
        <Input maxLength={100} allowClear placeholder="搜索隐患标题" />
      </Form.Item>
      {!fixedStatus && (
        <Form.Item name="status" label="状态">
          <Select
            allowClear
            placeholder="全部"
            style={{ width: 130 }}
            options={Object.entries(hazardStatuses).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Form.Item>
      )}
      <Form.Item name="severity" label="等级">
        <Select
          allowClear
          style={{ width: 100 }}
          options={[
            { value: 'GENERAL', label: '一般' },
            { value: 'MAJOR', label: '重大' },
          ]}
        />
      </Form.Item>
      <Form.Item name="locationId" label="地点">
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          style={{ width: 160 }}
          loading={locations.isFetching}
          options={locations.data?.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
        />
      </Form.Item>
      <Form.Item name="permitId" label="作业 ID">
        <InputNumber min={1} max={2147483647} precision={0} />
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
      {locations.isError && (
        <Button danger onClick={() => void locations.refetch()}>
          地点加载失败，重试
        </Button>
      )}
    </Form>
  );
}
