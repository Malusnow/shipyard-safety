import { Card, Col, Row, Statistic } from 'antd';
import type { MetricItem } from '../types';

export function MetricCards({ items }: { items: MetricItem[] }) {
  return (
    <Row gutter={[16, 16]}>
      {items.map((item) => (
        <Col key={item.label} xs={24} sm={12} xl={8}>
          <Card>
            <Statistic title={item.label} value={item.value} />
          </Card>
        </Col>
      ))}
    </Row>
  );
}
