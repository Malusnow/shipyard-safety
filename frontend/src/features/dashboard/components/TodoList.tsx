import { Card, Empty, List, Typography } from 'antd';
import { Link } from 'react-router';
import type { TodoItem } from '../types';

export function TodoList({ items }: { items: TodoItem[] }) {
  return (
    <Card title="待办事项">
      <List
        dataSource={items}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="暂无待办"
            />
          ),
        }}
        renderItem={(item) => (
          <List.Item
            actions={[
              <Link key="view" to={item.to}>
                查看
              </Link>,
            ]}
          >
            <Typography.Text>
              {item.label}：{item.count}
            </Typography.Text>
          </List.Item>
        )}
      />
    </Card>
  );
}
