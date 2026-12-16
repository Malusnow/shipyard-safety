import { Button, Form, Select, Space } from 'antd';
import type { Approval } from '../types';

export function ApprovalFilterForm({
  onSearch,
}: {
  onSearch: (result?: Approval['result']) => void;
}) {
  const [form] = Form.useForm<{ result?: Approval['result'] }>();

  return (
    <Form form={form} layout="inline" onFinish={(v) => onSearch(v.result)}>
      <Form.Item name="result" label="审批结果">
        <Select
          allowClear
          style={{ width: 140 }}
          options={[
            { value: 'APPROVED', label: '批准' },
            { value: 'RETURNED', label: '退回' },
          ]}
        />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit">
          查询
        </Button>
        <Button
          onClick={() => {
            form.resetFields();
            onSearch();
          }}
        >
          重置
        </Button>
      </Space>
    </Form>
  );
}
