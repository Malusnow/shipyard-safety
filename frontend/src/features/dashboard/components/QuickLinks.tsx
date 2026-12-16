import { Card, Space } from 'antd';
import { Link } from 'react-router';
import type { QuickLink } from '../types';

export function QuickLinks({ items }: { items: QuickLink[] }) {
  return (
    <Card title="快捷入口">
      <Space size="large" wrap>
        {items.map((item) => (
          <Link key={item.to} to={item.to}>
            {item.label}
          </Link>
        ))}
      </Space>
    </Card>
  );
}
