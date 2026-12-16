import { getDefaultStatisticsParams } from '../statistics-dates';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { Dayjs } from 'dayjs';
import { Button, DatePicker, Form, Select, Space } from 'antd';
import type { StatisticsParams } from '../types';

dayjs.extend(utc);

dayjs.extend(timezone);

interface FilterValues {
  dates: [Dayjs, Dayjs];
  granularity: StatisticsParams['granularity'];
}

function formValues(params: StatisticsParams): FilterValues {
  return {
    dates: [dayjs(params.startDate), dayjs(params.endDate)],
    granularity: params.granularity,
  };
}

export function StatisticsFilterForm({
  initialParams,
  onSearch,
  onReset,
  loading,
}: {
  initialParams: StatisticsParams;
  onSearch: (params: StatisticsParams) => void;
  onReset: (params: StatisticsParams) => void;
  loading: boolean;
}) {
  const [form] = Form.useForm<FilterValues>();

  return (
    <Form
      form={form}
      layout="inline"
      initialValues={formValues(initialParams)}
      className="statistics-filter"
      onFinish={({ dates, granularity }) =>
        onSearch({
          startDate: dates[0].format('YYYY-MM-DD'),
          endDate: dates[1].format('YYYY-MM-DD'),
          granularity,
        })
      }
    >
      <Form.Item
        name="dates"
        label="日期范围（上海）"
        rules={[
          { required: true, message: '请选择完整日期范围' },
          {
            validator: (_, dates: FilterValues['dates'] | null) => {
              if (!dates || !dates[0] || !dates[1])
                return Promise.reject(new Error('请选择完整日期范围'));
              const start = dates[0].format('YYYY-MM-DD');
              const end = dates[1].format('YYYY-MM-DD');
              const days = dayjs.utc(end).diff(dayjs.utc(start), 'day') + 1;
              return days >= 1 &&
                days <= 366 &&
                start >= '1000-01-01' &&
                end <= dayjs().tz('Asia/Shanghai').format('YYYY-MM-DD')
                ? Promise.resolve()
                : Promise.reject(
                    new Error('请选择不晚于上海今天的1至366个自然日'),
                  );
            },
          },
        ]}
      >
        <DatePicker.RangePicker
          allowClear={false}
          disabledDate={(date) =>
            date.format('YYYY-MM-DD') >
              dayjs().tz('Asia/Shanghai').format('YYYY-MM-DD') ||
            date.year() < 1000
          }
        />
      </Form.Item>
      <Form.Item name="granularity" label="趋势粒度">
        <Select
          style={{ width: 90 }}
          options={[
            { value: 'day', label: '日' },
            { value: 'month', label: '月' },
          ]}
        />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit" loading={loading}>
          查询
        </Button>
        <Button
          onClick={() => {
            const params = getDefaultStatisticsParams();
            form.setFieldsValue(formValues(params));
            form.setFields([{ name: 'dates', errors: [] }]);
            onReset(params);
          }}
        >
          重置
        </Button>
      </Space>
    </Form>
  );
}
