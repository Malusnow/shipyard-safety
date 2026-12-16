import {
  Alert,
  Button,
  DatePicker,
  Form,
  Input,
  Select,
  Space,
  Typography,
} from 'antd';
import type { Dayjs } from 'dayjs';
import type { BasicOption } from '../../basic-data/types';
import type { EditablePermitInput, Permit, PermitInput } from '../types';
import { dayjs } from '../permit-status';

interface Values {
  workTypeId: number;
  locationId: number;
  title: string;
  description: string;
  safetyMeasures: string;
  plannedStartAt: Dayjs;
  plannedEndAt: Dayjs;
}

type Props = { pending: boolean; error: Error | null; onCancel: () => void } & (
  | {
      mode: 'create';
      workTypes: BasicOption[];
      locations: BasicOption[];
      onSubmit: (input: PermitInput) => void;
    }
  | {
      mode: 'edit';
      permit: Permit;
      onSubmit: (input: EditablePermitInput) => void;
    }
);

export function PermitForm(props: Props) {
  const [form] = Form.useForm<Values>();

  function submit(values: Values) {
    // 将上海计划时间转换为 UTC 提交值。
    const plannedStartAt = dayjs
      .tz(values.plannedStartAt.format('YYYY-MM-DD HH:mm:ss'), 'Asia/Shanghai')
      .toISOString();
    const plannedEndAt = dayjs
      .tz(values.plannedEndAt.format('YYYY-MM-DD HH:mm:ss'), 'Asia/Shanghai')
      .toISOString();
    const editable = {
      title: values.title,
      description: values.description,
      safetyMeasures: values.safetyMeasures,
      plannedStartAt,
      plannedEndAt,
    };
    if (props.mode === 'create') {
      props.onSubmit({
        ...editable,
        workTypeId: values.workTypeId,
        locationId: values.locationId,
      });
      return;
    }

    // 提取申请编辑后的变更字段。
    const changes: EditablePermitInput = {};
    for (const key of [
      'title',
      'description',
      'safetyMeasures',
      'plannedStartAt',
      'plannedEndAt',
    ] as const) {
      const original =
        key === 'plannedStartAt' || key === 'plannedEndAt'
          ? dayjs(props.permit[key]).toISOString()
          : props.permit[key];
      if (editable[key] !== original) changes[key] = editable[key];
    }
    if (Object.keys(changes).length === 0) props.onCancel();
    else props.onSubmit(changes);
  }


  const initialValues =
    props.mode === 'edit'
      ? {
          ...props.permit,
          plannedStartAt: dayjs(
            dayjs(props.permit.plannedStartAt)
              .tz('Asia/Shanghai')
              .format('YYYY-MM-DD HH:mm:ss'),
          ),
          plannedEndAt: dayjs(
            dayjs(props.permit.plannedEndAt)
              .tz('Asia/Shanghai')
              .format('YYYY-MM-DD HH:mm:ss'),
          ),
        }
      : undefined;

  return (
    <Form
      form={form}
      layout="vertical"
      disabled={props.pending}
      initialValues={initialValues}
      onFinish={submit}
    >
      {props.mode === 'create' ? (
        <>
          <Form.Item
            name="workTypeId"
            label="作业类别"
            rules={[{ required: true, message: '请选择作业类别' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={props.workTypes.map((v) => ({
                value: v.id,
                label: v.name,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="locationId"
            label="作业地点"
            rules={[{ required: true, message: '请选择作业地点' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={props.locations.map((v) => ({
                value: v.id,
                label: v.name,
              }))}
            />
          </Form.Item>
        </>
      ) : (
        <Typography.Paragraph>
          作业类别：{props.permit.workTypeName} 地点：
          {props.permit.locationName}（不可修改）
        </Typography.Paragraph>
      )}
      <Form.Item
        name="title"
        label="申请标题"
        rules={[
          { required: true, whitespace: true, message: '请输入申请标题' },
          { max: 100 },
        ]}
      >
        <Input maxLength={100} />
      </Form.Item>
      <Form.Item
        name="description"
        label="作业说明"
        rules={[
          { required: true, whitespace: true, message: '请输入作业说明' },
          { max: 10000 },
        ]}
      >
        <Input.TextArea rows={4} maxLength={10000} showCount />
      </Form.Item>
      <Form.Item
        name="safetyMeasures"
        label="安全措施"
        rules={[
          { required: true, whitespace: true, message: '请输入安全措施' },
          { max: 10000 },
        ]}
      >
        <Input.TextArea rows={4} maxLength={10000} showCount />
      </Form.Item>
      <Typography.Paragraph type="secondary">
        计划时间按上海时间填写
      </Typography.Paragraph>
      <Form.Item
        name="plannedStartAt"
        label="计划开始时间"
        rules={[{ required: true, message: '请选择开始时间' }]}
      >
        <DatePicker
          showTime
          format="YYYY-MM-DD HH:mm:ss"
          style={{ width: '100%' }}
        />
      </Form.Item>
      <Form.Item
        name="plannedEndAt"
        label="计划结束时间"
        dependencies={['plannedStartAt']}
        rules={[
          { required: true, message: '请选择结束时间' },
          {
            validator: (_, end: Dayjs | undefined) => {
              if (!end) return Promise.resolve();
              const start = form.getFieldValue('plannedStartAt') as
                Dayjs | undefined;
              if (start && !end.isAfter(start))
                return Promise.reject(new Error('结束时间必须晚于开始时间'));
              if (
                !dayjs
                  .tz(end.format('YYYY-MM-DD HH:mm:ss'), 'Asia/Shanghai')
                  .isAfter(dayjs())
              )
                return Promise.reject(new Error('计划结束时间已过期'));
              return Promise.resolve();
            },
          },
        ]}
      >
        <DatePicker
          showTime
          format="YYYY-MM-DD HH:mm:ss"
          style={{ width: '100%' }}
        />
      </Form.Item>
      {props.error && (
        <Alert
          type="error"
          showIcon
          title={props.error.message}
          style={{ marginBottom: 16 }}
        />
      )}
      {props.mode === 'create' && (
        <Typography.Paragraph type="secondary">
          提交后进入待审批状态
        </Typography.Paragraph>
      )}
      <Space>
        <Button type="primary" htmlType="submit" loading={props.pending}>
          {props.mode === 'create' ? '提交申请' : '保存修改'}
        </Button>
        <Button onClick={props.onCancel}>取消</Button>
      </Space>
    </Form>
  );
}
