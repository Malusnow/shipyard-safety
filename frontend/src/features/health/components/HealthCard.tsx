import { Alert, Button, Card, Space } from 'antd';

interface HealthCardProps {
  loading: boolean;
  connected: boolean;
  error?: string;
  onCheck: () => void;
}

export function HealthCard({
  loading,
  connected,
  error,
  onCheck,
}: HealthCardProps) {
  return (
    <Card title="系统健康检查" style={{ width: 400 }}>
      <Space direction="vertical">
        <Button
          type="primary"
          loading={loading}
          onClick={onCheck}
        >
          检查数据库连接
        </Button>

        {error ? (
          <Alert type="error" message={error} />
        ) : connected ? (
          <Alert
            type="success"
            message="数据库连接成功"
          />
        ) : (
          <Alert
            type="info"
            message="尚未进行连接检查"
          />
        )}
      </Space>
    </Card>
  );
}