import { Alert, Button, Checkbox, Form, Input, Modal, Space } from 'antd';
import type { PermitExecutionOperation } from '../types';

export function PermitExecutionModal({
  action,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  action: 'complete' | 'suspend' | 'resume' | 'terminate';
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
  onSubmit: (operation: PermitExecutionOperation) => void;
}) {
  const [form] = Form.useForm<{ siteCleared: boolean; reason: string }>();

  const label = {
    complete: '完成作业',
    suspend: '暂停作业',
    resume: '恢复作业',
    terminate: '终止作业',
  }[action];

  return (
    <Modal
      open
      centered
      title={label}
      footer={null}
      onCancel={onCancel}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: false }}
    >
      <Form
        form={form}
        layout="vertical"
        disabled={pending}
        onFinish={(values) =>
          onSubmit(
            action === 'complete'
              ? { type: action, siteCleared: true }
              : { type: action, reason: values.reason.trim() },
          )
        }
      >
        {action === 'terminate' && (
          <Alert
            type="warning"
            showIcon
            title="终止后不能恢复，审批历史和关联隐患仍保留，隐患不会自动关闭。"
          />
        )}
        {action === 'complete' ? (
          <Form.Item
            name="siteCleared"
            valuePropName="checked"
            rules={[
              {
                validator: (_, value: unknown) =>
                  value === true
                    ? Promise.resolve()
                    : Promise.reject(new Error('请确认作业完成且现场已清理')),
              },
            ]}
          >
            <Checkbox>已完成作业并清理现场</Checkbox>
          </Form.Item>
        ) : (
          <Form.Item
            name="reason"
            label={`${label}原因`}
            rules={[
              { required: true, whitespace: true, message: '请输入原因' },
              { max: 10000 },
            ]}
          >
            <Input.TextArea rows={4} maxLength={10000} showCount />
          </Form.Item>
        )}
        {error && <Alert type="error" showIcon title={error.message} />}

        <Space>
          <Button
            type="primary"
            danger={action === 'terminate'}
            htmlType="submit"
            loading={pending}
          >
            {label}
          </Button>
          <Button onClick={onCancel}>返回</Button>
        </Space>
      </Form>
    </Modal>
  );
}
