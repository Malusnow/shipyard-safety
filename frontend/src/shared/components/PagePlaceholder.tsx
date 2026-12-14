import { Card, Typography } from 'antd';

export function PagePlaceholder({ title }: { title: string }) {
  return (
    <>
      <Typography.Title level={2}>{title}</Typography.Title>
      <Card>
        <Typography.Text type="secondary">该功能尚未开发。</Typography.Text>
      </Card>
    </>
  );
}
