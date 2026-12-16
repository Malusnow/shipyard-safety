import {
  Alert,
  Button,
  Descriptions,
  Form,
  Input,
  Modal,
  Radio,
  Space,
} from 'antd';
import { formatPermitTime } from '../../permits/permit-status';
import type { HazardDetail, ReinspectionInput } from '../types';

export function HazardReinspectionModal({
  rectification,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  rectification: HazardDetail['attempts'][number]['rectification'];
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
  onSubmit: (input: ReinspectionInput) => void;
}) {
  return (
    <Modal
      open
      centered
      title="提交复查"
      footer={null}
      onCancel={onCancel}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: false }}
    >
      <Descriptions
        column={1}
        styles={{
          content: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
        }}
        items={[
          { key: 'id', label: '整改记录', children: `#${rectification.id}` },
          {
            key: 'person',
            label: '整改人',
            children: `${rectification.rectifierName}（${rectification.rectifierEmployeeNo}）`,
          },
          {
            key: 'time',
            label: '提交时间',
            children: formatPermitTime(rectification.createdAt),
          },
          {
            key: 'content',
            label: '实际整改措施及完成情况',
            children: rectification.content,
          },
        ]}
      />
      <Form<Omit<ReinspectionInput, 'rectificationId'>>
        layout="vertical"
        disabled={pending}
        onFinish={(values) => {
          if (!pending)
            onSubmit({ ...values, rectificationId: rectification.id });
        }}
      >
        <Form.Item
          name="result"
          label="复查结果"
          rules={[{ required: true, message: '请选择复查结果' }]}
        >
          <Radio.Group
            options={[
              { value: 'PASSED', label: '通过' },
              { value: 'FAILED', label: '不通过' },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="opinion"
          label="复查意见"
          rules={[
            { required: true, whitespace: true, message: '请填写复查意见' },
            { max: 10000, message: '最多10000字符' },
          ]}
        >
          <Input.TextArea rows={4} maxLength={10000} showCount />
        </Form.Item>
        {error && <Alert type="error" showIcon title={error.message} />}
        <Space>
          <Button type="primary" htmlType="submit" loading={pending}>
            提交复查
          </Button>
          <Button disabled={pending} onClick={onCancel}>
            取消
          </Button>
        </Space>
      </Form>
    </Modal>
  );
}
