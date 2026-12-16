import { Alert, Form, Input, Modal, Select, Typography } from 'antd';
import type { CreateUserInput, Role, UpdateUserInput, User } from '../types';

type Props = {
  roles: Role[];
  currentUserId: number;
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
} & (
  | { mode: 'create'; onSubmit: (values: CreateUserInput) => void }
  | { mode: 'edit'; user: User; onSubmit: (values: UpdateUserInput) => void }
);

export function UserFormModal(props: Props) {
  const [form] = Form.useForm<CreateUserInput>();
  const isSelf = props.mode === 'edit' && props.user.id === props.currentUserId;

  function submit(values: CreateUserInput) {
    if (props.mode === 'create') {
      props.onSubmit({
        employeeNo: values.employeeNo,
        realName: values.realName,
        roleId: values.roleId,
        password: values.password,
      });
      return;
    }
    const input: UpdateUserInput = {};
    if (values.realName !== props.user.realName)
      input.realName = values.realName;
    if (values.roleId !== props.user.roleId) input.roleId = values.roleId;
    if (Object.keys(input).length === 0) {
      props.onCancel();
      return;
    }
    props.onSubmit(input);
  }

  return (
    <Modal
      centered
      open
      title={props.mode === 'create' ? '新建用户' : '编辑用户'}
      okText="保存"
      cancelText="取消"
      confirmLoading={props.pending}
      closable={!props.pending}
      mask={{ closable: false }}
      keyboard={!props.pending}
      cancelButtonProps={{ disabled: props.pending }}
      onCancel={props.onCancel}
      onOk={() => form.submit()}
    >
      <Form
        form={form}
        layout="vertical"
        disabled={props.pending}
        onFinish={submit}
        initialValues={
          props.mode === 'edit'
            ? {
                employeeNo: props.user.employeeNo,
                realName: props.user.realName,
                roleId: props.user.roleId,
              }
            : undefined
        }
      >
        <Form.Item
          name="employeeNo"
          label="工号"
          rules={[
            { required: true, whitespace: true, message: '请输入工号' },
            { max: 32, message: '工号不能超过32字符' },
          ]}
        >
          <Input
            disabled={props.mode === 'edit'}
            maxLength={32}
            autoComplete="off"
          />
        </Form.Item>
        <Form.Item
          name="realName"
          label="姓名"
          rules={[
            { required: true, whitespace: true, message: '请输入姓名' },
            { max: 50, message: '姓名不能超过50字符' },
          ]}
        >
          <Input maxLength={50} />
        </Form.Item>
        <Form.Item
          name="roleId"
          label="角色"
          rules={[{ required: true, message: '请选择角色' }]}
          extra={isSelf ? '不能修改自身角色' : undefined}
        >
          <Select
            disabled={isSelf || props.pending}
            options={props.roles.map((role) => ({
              value: role.id,
              label: role.name,
            }))}
          />
        </Form.Item>
        {props.mode === 'create' && (
          <>
            <Form.Item
              name="password"
              label="密码"
              rules={[
                { required: true, whitespace: true, message: '请输入密码' },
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
            <Typography.Paragraph type="secondary">
              新建账号默认启用
            </Typography.Paragraph>
          </>
        )}
        {props.error && (
          <Alert type="error" showIcon title={props.error.message} />
        )}
      </Form>
    </Modal>
  );
}
