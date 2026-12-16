import { Button, Form, Input, Select, Space } from 'antd';
import type { BasicDataFilters } from '../types';

interface Props {
  onSearch: (values: BasicDataFilters) => void;
  onReset: () => void;
}

export function WorkTypeFilterForm({ onSearch, onReset }: Props) {
  const [form] = Form.useForm<BasicDataFilters>();

  return (
    <Form
      form={form}
      layout="inline"
      onFinish={onSearch}
      style={{ rowGap: 16 }}
    >
      <Form.Item
        name="keyword"
        label="名称"
        rules={[{ max: 50, message: '名称不能超过50字符' }]}
      >
        <Input allowClear placeholder="请输入作业类别名称" maxLength={50} />
      </Form.Item>
      <Form.Item name="status" label="状态">
        <Select
          allowClear
          placeholder="全部状态"
          style={{ width: 120 }}
          options={[
            { value: 1, label: '启用' },
            { value: 0, label: '停用' },
          ]}
        />
      </Form.Item>
      <Form.Item>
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
      </Form.Item>
    </Form>
  );
}
