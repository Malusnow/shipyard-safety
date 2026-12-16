import { Alert, Form, Input, Modal, Typography } from 'antd';
import type {
  BasicItem,
  CreateBasicItemInput,
  UpdateBasicItemInput,
} from '../types';

type Props = {
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
} & (
  | { mode: 'create'; onSubmit: (values: CreateBasicItemInput) => void }
  | {
      mode: 'edit';
      item: BasicItem;
      onSubmit: (values: UpdateBasicItemInput) => void;
    }
);

export function WorkLocationFormModal(props: Props) {
  const [form] = Form.useForm<CreateBasicItemInput>();

  function submit(values: CreateBasicItemInput) {
    const description = values.description?.trim() ? values.description : null;
    if (props.mode === 'create') {
      props.onSubmit({ name: values.name, description });
      return;
    }
    const input: UpdateBasicItemInput = {};
    if (values.name !== props.item.name) input.name = values.name;
    if (description !== props.item.description) input.description = description;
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
      title={props.mode === 'create' ? '新建作业地点' : '编辑作业地点'}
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
            ? { name: props.item.name, description: props.item.description }
            : undefined
        }
      >
        <Form.Item
          name="name"
          label="名称"
          rules={[
            { required: true, whitespace: true, message: '请输入作业地点名称' },
            { max: 100, message: '名称不能超过100字符' },
          ]}
        >
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item
          name="description"
          label="描述"
          rules={[{ max: 500, message: '描述不能超过500字符' }]}
        >
          <Input.TextArea rows={4} maxLength={500} showCount />
        </Form.Item>
        {props.mode === 'create' && (
          <Typography.Paragraph type="secondary">
            新建作业地点默认启用
          </Typography.Paragraph>
        )}
        {props.error && (
          <Alert type="error" showIcon title={props.error.message} />
        )}
      </Form>
    </Modal>
  );
}
