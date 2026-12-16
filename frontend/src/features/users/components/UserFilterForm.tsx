import { Button, Form, Input, Select, Space } from 'antd';
import type { Role, UserFilters } from '../types';

interface Props {
  roles: Role[];
  rolesLoading: boolean;
  onSearch: (values: UserFilters) => void;
  onReset: () => void;
}

export function UserFilterForm({
  roles,
  rolesLoading,
  onSearch,
  onReset,
}: Props) {
  const [form] = Form.useForm<UserFilters>();

  return (
    <Form
      form={form}
      layout="inline"
      onFinish={onSearch}
      style={{ rowGap: 16 }}
    >
      <Form.Item
        name="keyword"
        label="工号或姓名"
        rules={[{ max: 50, message: '关键词不能超过50字符' }]}
      >
        <Input allowClear placeholder="请输入工号或姓名" maxLength={50} />
      </Form.Item>
      <Form.Item name="roleId" label="角色">
        <Select
          allowClear
          placeholder="全部角色"
          loading={rolesLoading}
          style={{ width: 160 }}
          options={roles.map((role) => ({ value: role.id, label: role.name }))}
        />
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
