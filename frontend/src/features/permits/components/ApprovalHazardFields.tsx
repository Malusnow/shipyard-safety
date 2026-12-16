import { Button, Card, Form, Input, Select, Space } from 'antd';

export function ApprovalHazardFields() {
  return (
    <Form.List name="hazards">
      {(fields, { add, remove }) => (
        <Space orientation="vertical" style={{ width: '100%' }}>
          {fields.map((field, index) => (
            <Card
              key={field.key}
              size="small"
              title={`隐患 ${index + 1}`}
              extra={
                <Button danger onClick={() => remove(field.name)}>
                  删除本条
                </Button>
              }
            >
              <Form.Item
                name={[field.name, 'title']}
                label="隐患标题"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: '请输入隐患标题',
                  },
                  { max: 100 },
                ]}
              >
                <Input maxLength={100} />
              </Form.Item>
              <Form.Item
                name={[field.name, 'description']}
                label="隐患描述"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: '请输入隐患描述',
                  },
                  { max: 10000 },
                ]}
              >
                <Input.TextArea rows={3} maxLength={10000} showCount />
              </Form.Item>
              <Form.Item
                name={[field.name, 'severity']}
                label="等级"
                rules={[{ required: true, message: '请选择等级' }]}
              >
                <Select
                  options={[
                    { value: 'GENERAL', label: '一般' },
                    { value: 'MAJOR', label: '重大' },
                  ]}
                />
              </Form.Item>
            </Card>
          ))}
          <Button onClick={() => add()}>添加隐患</Button>
        </Space>
      )}
    </Form.List>
  );
}
