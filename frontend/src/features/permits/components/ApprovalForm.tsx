import { Alert, App, Button, Form, Input, Radio } from 'antd';
import type { ApprovalInput } from '../types';
import { ApprovalHazardFields } from './ApprovalHazardFields';

export function ApprovalForm({
  pending,
  error,
  cannotApprove,
  onSubmit,
}: {
  pending: boolean;
  error: Error | null;
  cannotApprove: string | undefined;
  onSubmit: (input: ApprovalInput) => void;
}) {
  const [form] = Form.useForm<ApprovalInput>();
  const result = Form.useWatch('result', form);
  const { modal } = App.useApp();

  function submit(values: ApprovalInput) {
    const input: ApprovalInput =
      values.result === 'APPROVED'
        ? { result: values.result, opinion: values.opinion }
        : values;
    modal.confirm({
      centered: true,
      title: values.result === 'APPROVED' ? '确认批准申请？' : '确认退回申请？',
      content:
        values.result === 'RETURNED'
          ? `本次同时登记 ${values.hazards?.length ?? 0} 条隐患。`
          : '确认已完成现场检查并满足批准条件。',
      onOk: () => onSubmit(input),
      okText: '确认提交',
      cancelText: '取消',
    });
  }

  return (
    <Form form={form} layout="vertical" disabled={pending} onFinish={submit}>
      <Form.Item
        name="result"
        label="审批结果"
        rules={[{ required: true, message: '请选择审批结果' }]}
      >
        <Radio.Group
          options={[
            { value: 'APPROVED', label: '批准', disabled: !!cannotApprove },
            { value: 'RETURNED', label: '退回' },
          ]}
        />
      </Form.Item>
      <Form.Item
        name="opinion"
        label="现场检查及审批意见"
        rules={[
          { required: true, whitespace: true, message: '请输入检查及审批意见' },
          { max: 10000 },
        ]}
      >
        <Input.TextArea rows={4} maxLength={10000} showCount />
      </Form.Item>
      {/* 卸载时由 Form 保留字段值；批准时不校验隐藏条目，也不发送隐患字段。 */}
      {result === 'RETURNED' && (
        <Form.Item label="本次发现的隐患（可不登记）">
          <ApprovalHazardFields />
        </Form.Item>
      )}
      {error && (
        <Alert
          type="error"
          showIcon
          title={error.message}
          style={{ marginBottom: 16 }}
        />
      )}
      <Button
        type="primary"
        htmlType="submit"
        loading={pending}
        disabled={!result || (result === 'APPROVED' && !!cannotApprove)}
      >
        {result === 'RETURNED' ? '提交退回' : '提交批准'}
      </Button>
    </Form>
  );
}
