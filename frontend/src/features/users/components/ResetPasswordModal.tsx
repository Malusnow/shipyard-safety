import { Alert, Form, Input, Modal, Typography } from 'antd';
import type { ResetPasswordInput, User } from '../types';

interface Props {
  user: User;
  pending: boolean;
  error: Error | null;
  onSubmit: (values: ResetPasswordInput) => void;
  onCancel: () => void;
}

export function ResetPasswordModal({
  user,
  pending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const [form] = Form.useForm<ResetPasswordInput>();

  return (
    <Modal
      centered
      open
      title="重置密码"
      okText="重置"
      cancelText="取消"
      confirmLoading={pending}
      closable={!pending}
      mask={{ closable: false }}
      keyboard={!pending}
      cancelButtonProps={{ disabled: pending }}
      onCancel={onCancel}
      onOk={() => form.submit()}
    >
      <Typography.Paragraph>
        账号：{user.employeeNo}（{user.realName}）
      </Typography.Paragraph>
      <Form
        form={form}
        layout="vertical"
        disabled={pending}
        onFinish={onSubmit}
      >
        <Form.Item
          name="newPassword"
          label="新密码"
          rules={[
            { required: true, whitespace: true, message: '请输入新密码' },
            {
              validator: (_, value: string | undefined) =>
                !value ||
                (Array.from(value).length >= 8 &&
                  new TextEncoder().encode(value).length <= 72)
                  ? Promise.resolve()
                  : Promise.reject(
                      new Error('密码至少8字符且 UTF-8 不超过72字节'),
                    ),
            },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        {error && <Alert type="error" showIcon title={error.message} />}
      </Form>
    </Modal>
  );
}
