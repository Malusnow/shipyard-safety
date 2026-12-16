import { Alert, Button, Form, Input, Modal, Space } from 'antd';
import type { RectificationInput } from '../types';

export function HazardRectificationModal({
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
  onSubmit: (input: RectificationInput) => void;
}) {
  return (
    <Modal
      open
      centered
      title="提交整改"
      footer={null}
      onCancel={onCancel}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: false }}
    >
      <Form<RectificationInput>
        layout="vertical"
        disabled={pending}
        onFinish={(values) => {
          if (!pending) onSubmit(values);
        }}
      >
        <Form.Item
          name="content"
          label="实际整改措施及完成情况"
          rules={[
            {
              required: true,
              whitespace: true,
              message: '请填写实际整改措施及完成情况',
            },
            { max: 10000, message: '最多10000字符' },
          ]}
        >
          <Input.TextArea rows={6} maxLength={10000} showCount />
        </Form.Item>
        {error && <Alert type="error" showIcon title={error.message} />}
        <Space>
          <Button type="primary" htmlType="submit" loading={pending}>
            提交整改
          </Button>
          <Button disabled={pending} onClick={onCancel}>
            取消
          </Button>
        </Space>
      </Form>
    </Modal>
  );
}
