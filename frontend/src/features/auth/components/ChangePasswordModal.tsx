import { Alert, Form, Input, Modal } from 'antd';
import type { ChangePasswordInput } from '../types';

interface Props {
  pending: boolean;
  error: Error | null;
  onSubmit: (input: ChangePasswordInput) => void;
  onCancel: () => void;
}

export function ChangePasswordModal({
  pending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const [form] = Form.useForm<
    ChangePasswordInput & { confirmPassword: string }
  >();
  const passwordRules = [
    { required: true, whitespace: true, message: '请输入密码' },
    {
      validator: (_: unknown, value: string | undefined) =>
        !value ||
        (Array.from(value).length >= 8 &&
          new TextEncoder().encode(value).length <= 72)
          ? Promise.resolve()
          : Promise.reject(new Error('密码至少8字符且 UTF-8 不超过72字节')),
    },
  ];

  return (
    <Modal
      centered
      open
      title="修改密码"
      okText="保存"
      cancelText="取消"
      confirmLoading={pending}
      okButtonProps={{ disabled: pending }}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: false }}
      cancelButtonProps={{ disabled: pending }}
      onCancel={onCancel}
      onOk={() => form.submit()}
    >
      <Form
        form={form}
        layout="vertical"
        disabled={pending}
        onFinish={({ oldPassword, newPassword }) => {
          if (!pending) onSubmit({ oldPassword, newPassword });
        }}
      >
        <Form.Item name="oldPassword" label="当前密码" rules={passwordRules}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label="新密码"
          dependencies={['oldPassword']}
          rules={[
            ...passwordRules,
            ({ getFieldValue }) => ({
              validator: (_, value: string | undefined) =>
                !value || value !== getFieldValue('oldPassword')
                  ? Promise.resolve()
                  : Promise.reject(new Error('新密码不能与当前密码相同')),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="确认新密码"
          dependencies={['newPassword']}
          rules={[
            { required: true, message: '请再次输入新密码' },
            ({ getFieldValue }) => ({
              validator: (_, value: string | undefined) =>
                !value || value === getFieldValue('newPassword')
                  ? Promise.resolve()
                  : Promise.reject(new Error('两次新密码输入不一致')),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        {error && <Alert type="error" showIcon title={error.message} />}
      </Form>
    </Modal>
  );
}
