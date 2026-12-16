import { useEffect, useState } from 'react';
import { Alert, App, Button, Descriptions, Space, Typography } from 'antd';
import type { CurrentUser } from '../../auth/types';
import type { Permit, PermitExecutionOperation } from '../types';
import { formatPermitTime } from '../permit-status';

export function PermitExecutionPanel({
  permit: p,
  user,
  openHazards,
  pending,
  error,
  onAction,
}: {
  permit: Permit;
  user: CurrentUser;
  openHazards: boolean;
  pending: boolean;
  error: Error | null;
  onAction: (action: PermitExecutionOperation['type']) => void;
}) {
  const { modal } = App.useApp();

  // 让已打开页面在许可窗口边界更新入口，不改变服务端状态。
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [p.plannedStartAt, p.plannedEndAt]);

  // 按许可窗口、隐患及角色计算可用操作。
  const windowReason =
    now < Date.parse(p.plannedStartAt)
      ? '尚未到计划开始时间'
      : now >= Date.parse(p.plannedEndAt)
        ? '许可已过期'
        : undefined;
  const owned = user.roleCode === 'WORKER' && user.id === p.applicantId;
  const safety = user.roleCode === 'SAFETY_MANAGER';
  const actions: {
    type: PermitExecutionOperation['type'];
    label: string;
    reason?: string;
  }[] = [];

  if (owned && p.status === 'APPROVED')
    actions.push({
      type: 'start',
      label: '开始作业',
      reason:
        windowReason ?? (openHazards ? '关联隐患尚未全部关闭' : undefined),
    });
  if (owned && p.status === 'IN_PROGRESS')
    actions.push({
      type: 'complete',
      label: '完成作业',
      reason: openHazards ? '关联隐患尚未全部关闭' : undefined,
    });
  if (safety && p.status === 'IN_PROGRESS')
    actions.push({ type: 'suspend', label: '暂停作业' });
  if (safety && p.status === 'SUSPENDED')
    actions.push({
      type: 'resume',
      label: '恢复作业',
      reason:
        windowReason ?? (openHazards ? '关联隐患尚未全部关闭' : undefined),
    });
  if (safety && ['IN_PROGRESS', 'SUSPENDED'].includes(p.status))
    actions.push({ type: 'terminate', label: '终止作业' });

  return (
    <Space orientation="vertical" style={{ width: '100%' }}>
      <Descriptions
        column={{ xs: 1, sm: 2 }}
        items={[
          {
            key: 'start',
            label: '实际开始时间',
            children: p.actualStartAt ? formatPermitTime(p.actualStartAt) : '—',
          },
          {
            key: 'end',
            label: '实际结束时间',
            children: p.actualEndAt ? formatPermitTime(p.actualEndAt) : '—',
          },
          {
            key: 'by',
            label: '最近管控人',
            children:
              p.lastControlBy === null
                ? '暂无管控记录'
                : `${p.lastControlByName}（${p.lastControlByEmployeeNo}）`,
          },
          {
            key: 'at',
            label: '管控时间',
            children: p.lastControlAt ? formatPermitTime(p.lastControlAt) : '—',
          },
          {
            key: 'reason',
            label: '管控原因',
            span: 2,
            children: (
              <span
                style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
              >
                {p.lastControlReason ?? '—'}
              </span>
            ),
          },
        ]}
      />
      {now >= Date.parse(p.plannedEndAt) &&
        ['IN_PROGRESS', 'SUSPENDED'].includes(p.status) && (
          <Alert
            type="warning"
            showIcon
            title="许可已过期，请按现场安全要求处置；记录实际完成、暂停或终止不会延长许可。"
          />
        )}
      {error && <Alert type="error" showIcon title={error.message} />}
      {actions.map(({ type, label, reason }) => (
        <Space key={type} wrap>
          <Button
            danger={type === 'terminate'}
            disabled={pending || !!reason}
            onClick={() =>
              type === 'start'
                ? modal.confirm({
                    centered: true,
                    title: '确认开始作业？',
                    content:
                      '请确认现场已具备作业条件，开始后将记录实际开始时间。',
                    okText: '开始作业',
                    cancelText: '返回',
                    onOk: () => onAction('start'),
                  })
                : onAction(type)
            }
          >
            {label}
          </Button>
          {reason && (
            <Typography.Text type="warning">
              不能{label}：{reason}。
            </Typography.Text>
          )}
        </Space>
      ))}
    </Space>
  );
}
