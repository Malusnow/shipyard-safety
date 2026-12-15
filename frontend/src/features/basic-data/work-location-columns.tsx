import { Button, Space, Tag } from 'antd';
import type { TableColumnsType } from 'antd';
import type { BasicItem } from './types';

interface WorkLocationColumnsOptions {
  pendingStatusId: number | undefined;
  pendingDeleteId: number | undefined;
  onEdit: (item: BasicItem) => void;
  onChangeStatus: (item: BasicItem) => void;
  onDelete: (item: BasicItem) => void;
}

export function getWorkLocationColumns({
  pendingStatusId,
  pendingDeleteId,
  onEdit,
  onChangeStatus,
  onDelete,
}: WorkLocationColumnsOptions): TableColumnsType<BasicItem> {
  return [
    { title: '名称', dataIndex: 'name' },
    { title: '描述', dataIndex: 'description', ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      render: (status: BasicItem['status']) => (
        <Tag color={status === 1 ? 'success' : 'default'}>
          {status === 1 ? '启用' : '停用'}
        </Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      render: (value: string) =>
        new Date(value).toLocaleString('zh-CN', {
          timeZone: 'Asia/Shanghai',
          hour12: false,
        }),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_, item) => (
        <Space>
          <Button type="link" onClick={() => onEdit(item)}>
            编辑
          </Button>
          <Button
            type="link"
            danger={item.status === 1}
            disabled={pendingStatusId !== undefined}
            loading={pendingStatusId === item.id}
            onClick={() => onChangeStatus(item)}
          >
            {item.status === 1 ? '停用' : '启用'}
          </Button>
          <Button
            type="link"
            danger
            disabled={pendingDeleteId !== undefined}
            loading={pendingDeleteId === item.id}
            onClick={() => onDelete(item)}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];
}
