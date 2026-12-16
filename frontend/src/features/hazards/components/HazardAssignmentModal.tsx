import { Alert, Button, Form, Modal, Space, Typography } from 'antd';
import type { Hazard } from '../types';
import { AssigneeSelect, type AssigneeValue } from './AssigneeSelect';

export function HazardAssignmentModal({
  hazard,
  action,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  hazard: Hazard;
  action: 'assign' | 'reassign';
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
  onSubmit: (id: number) => void;
}) {
  return (
    <Modal
      open
      centered
      title={action === 'assign' ? '首次分配' : '重新分配'}
      footer={null}
      onCancel={onCancel}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: false }}
    >
      <Typography.Paragraph>
        当前责任人：
        {hazard.assigneeId === null
          ? '未分配'
          : `${hazard.assigneeName}（${hazard.assigneeEmployeeNo}）`}
      </Typography.Paragraph>
      <Form<{ assignee: AssigneeValue }>
        layout="vertical"
        disabled={pending}
        initialValues={
          hazard.assigneeId === null
            ? undefined
            : {
                assignee: {
                  value: hazard.assigneeId,
                  label: `${hazard.assigneeName}（${hazard.assigneeEmployeeNo}）`,
                },
              }
        }
        onFinish={(values) => {
          if (!pending) onSubmit(values.assignee.value);
        }}
      >
        <Form.Item
          name="assignee"
          label="整改责任人"
          rules={[{ required: true, message: '请选择整改责任人' }]}
        >
          <AssigneeSelect />
        </Form.Item>
        {error && <Alert type="error" showIcon title={error.message} />}
        <Space>
          <Button type="primary" htmlType="submit" loading={pending}>
            确认分配
          </Button>
          <Button disabled={pending} onClick={onCancel}>
            取消
          </Button>
        </Space>
      </Form>
    </Modal>
  );
}
