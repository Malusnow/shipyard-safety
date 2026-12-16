import {
  Alert,
  Button,
  Checkbox,
  Descriptions,
  Form,
  Input,
  Modal,
  Select,
  Space,
} from 'antd';
import type { Permit, PermitPatrolInput } from '../types';

export function PermitPatrolModal({
  permit,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  permit: Permit;
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
  onSubmit: (input: PermitPatrolInput) => void;
}) {
  const [form] = Form.useForm<PermitPatrolInput>();
  const suspend = Form.useWatch('suspendPermit', form);
  const severity = Form.useWatch('severity', form);

  return (
    <Modal
      open
      centered
      title="登记巡查隐患"
      footer={null}
      onCancel={onCancel}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: false }}
    >
      <Descriptions
        column={1}
        items={[
          {
            key: 'permit',
            label: '关联作业',
            children: `#${permit.id} ${permit.title}`,
          },
          { key: 'location', label: '地点', children: permit.locationName },
        ]}
      />

      <Form
        form={form}
        layout="vertical"
        disabled={pending}
        initialValues={{ severity: 'GENERAL', suspendPermit: false }}
        onFinish={(values) =>
          onSubmit({
            permitId: permit.id,
            title: values.title.trim(),
            description: values.description.trim(),
            severity: values.severity,
            ...(permit.status === 'IN_PROGRESS' && values.suspendPermit
              ? { suspendPermit: true, reason: values.reason!.trim() }
              : {}),
          })
        }
      >
        <Form.Item
          name="title"
          label="隐患标题"
          rules={[
            { required: true, whitespace: true, message: '请输入隐患标题' },
            { max: 100 },
          ]}
        >
          <Input maxLength={100} />
        </Form.Item>

        <Form.Item
          name="description"
          label="隐患描述"
          rules={[
            { required: true, whitespace: true, message: '请输入隐患描述' },
            { max: 10000 },
          ]}
        >
          <Input.TextArea rows={4} maxLength={10000} showCount />
        </Form.Item>

        <Form.Item name="severity" label="等级" rules={[{ required: true }]}>
          <Select
            options={[
              { value: 'GENERAL', label: '一般' },
              { value: 'MAJOR', label: '重大' },
            ]}
          />
        </Form.Item>
        {severity === 'MAJOR' && (
          <Alert
            type="warning"
            showIcon
            title="重大隐患须按现场安全要求处置。系统不会自动暂停作业，未选择暂停不代表可以违规继续作业。"
          />
        )}
        {permit.status === 'IN_PROGRESS' && (
          <>
            <Form.Item name="suspendPermit" valuePropName="checked">
              <Checkbox>同时暂停作业</Checkbox>
            </Form.Item>
            {suspend && (
              <Form.Item
                name="reason"
                label="暂停原因"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: '请输入暂停原因',
                  },
                  { max: 10000 },
                ]}
              >
                <Input.TextArea rows={3} maxLength={10000} showCount />
              </Form.Item>
            )}
          </>
        )}
        {error && <Alert type="error" showIcon title={error.message} />}

        <Space>
          <Button type="primary" htmlType="submit" loading={pending}>
            {suspend && permit.status === 'IN_PROGRESS'
              ? '登记并暂停作业'
              : '登记隐患'}
          </Button>
          <Button onClick={onCancel}>返回</Button>
        </Space>
      </Form>
    </Modal>
  );
}
