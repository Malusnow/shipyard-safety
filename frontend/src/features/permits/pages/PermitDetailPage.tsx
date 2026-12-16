import { useState } from 'react';
import {
  Alert,
  App,
  Button,
  Card,
  Flex,
  Result,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router';
import type { CurrentUser } from '../../auth/types';
import { usePermitDetailQuery } from '../hooks/usePermitDetailQuery';
import { usePermitMutations } from '../hooks/usePermitMutations';
import { useApprovalMutation } from '../hooks/useApprovalMutation';
import { PermitInfo } from '../components/PermitInfo';
import { ApprovalHistory } from '../components/ApprovalHistory';
import { PermitHazards } from '../components/PermitHazards';
import { PermitEditModal } from '../components/PermitEditModal';
import { ApprovalForm } from '../components/ApprovalForm';
import { ApiError } from '../../../shared/api/request';
import { permitStatuses } from '../permit-status';
export function PermitDetailPage() {
  const id = Number(useParams().id);
  const user = useOutletContext<CurrentUser>();
  const navigate = useNavigate();
  const location = useLocation();
  const { modal } = App.useApp();
  const [editing, setEditing] = useState(false);
  const query = usePermitDetailQuery(id);
  const mutation = usePermitMutations(() => setEditing(false));
  const approval = useApprovalMutation(id);
  const from: unknown = location.state?.permitFrom;
  const allowedSources =
    user.roleCode === 'WORKER'
      ? ['/permits/mine', '/permits/create']
      : user.roleCode === 'APPROVER'
        ? ['/permits/pending', '/permits/approvals']
        : ['/permits/monitor'];
  const back =
    typeof from === 'string' && allowedSources.includes(from)
      ? from
      : allowedSources[0];
  const backButton = (
    <Button onClick={() => void navigate(back)}>
      返回
      {back === '/permits/approvals'
        ? '审批历史'
        : back === '/permits/pending'
          ? '待审批'
          : back === '/permits/create'
            ? '新建申请'
            : back === '/permits/monitor'
              ? '作业列表'
              : '我的申请'}
    </Button>
  );
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647)
    return <Result status="404" title="申请不存在" extra={backButton} />;
  if (query.isPending) return <Spin />;
  if (query.isError)
    return (
      <Result
        status={
          query.error instanceof ApiError && query.error.status === 404
            ? '404'
            : 'error'
        }
        title={query.error.message}
        extra={
          <Space>
            {backButton}
            <Button onClick={() => void query.refetch()}>重试</Button>
          </Space>
        }
      />
    );
  const { permit: p, approvals, hazards } = query.data;
  const owned = user.roleCode === 'WORKER' && p.applicantId === user.id;
  const editable =
    owned && (p.status === 'RETURNED' || p.status === 'WITHDRAWN');
  const openHazards = hazards.some((h) => h.status !== 'CLOSED');
  const reason = p.expired
    ? '许可已过期，不能批准或重新提交。'
    : openHazards
      ? '关联隐患尚未全部关闭，当前不能批准或重新提交。'
      : undefined;
  const busy = mutation.isPending || approval.isPending || query.isFetching;
  function action(type: 'withdraw' | 'cancel' | 'resubmit') {
    const label = {
      withdraw: '撤回申请',
      cancel: '取消申请',
      resubmit: '重新提交',
    }[type];
    modal.confirm({
      centered: true,
      title: `确认${label}？`,
      content:
        type === 'cancel'
          ? '取消后不能重新提交，审批历史和关联隐患仍保留。'
          : type === 'withdraw'
            ? '撤回后可以编辑并重新提交。'
            : '确认申请信息后重新进入待审批。',
      okText: label,
      cancelText: '返回',
      okButtonProps: { danger: type === 'cancel' },
      onOk: () => mutation.mutate({ type, id }),
    });
  }
  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Flex justify="space-between" align="center" gap={16} wrap>
        <Typography.Title level={2} style={{ margin: 0 }}>
          #{p.id} {p.title}
        </Typography.Title>
        <Space wrap>
          <Tag color={permitStatuses[p.status].color}>
            {permitStatuses[p.status].label}
          </Tag>
          {p.expired && <Tag color="error">已过期</Tag>}
          <Button
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            刷新
          </Button>
          {backButton}
        </Space>
      </Flex>
      {reason && (
        <Alert
          type="warning"
          showIcon
          title={
            editable && p.expired
              ? '许可已过期，请先编辑计划时间后再重新提交。'
              : reason
          }
        />
      )}
      {mutation.error && !editing && (
        <Alert type="error" showIcon title={mutation.error.message} />
      )}
      {owned && (
        <Space wrap>
          {editable && (
            <>
              <Button
                disabled={busy}
                onClick={() => {
                  mutation.reset();
                  setEditing(true);
                }}
              >
                编辑申请
              </Button>
              <Button
                type="primary"
                disabled={busy || !!reason}
                onClick={() => action('resubmit')}
              >
                重新提交
              </Button>
            </>
          )}
          {p.status === 'PENDING' && (
            <Button disabled={busy} onClick={() => action('withdraw')}>
              撤回申请
            </Button>
          )}
          {['PENDING', 'RETURNED', 'WITHDRAWN', 'APPROVED'].includes(
            p.status,
          ) && (
            <Button danger disabled={busy} onClick={() => action('cancel')}>
              取消申请
            </Button>
          )}
        </Space>
      )}
      <Card title="申请信息">
        <PermitInfo permit={p} />
      </Card>
      <Card
        title={
          user.roleCode === 'APPROVER' && p.status !== 'PENDING'
            ? '我的审批记录'
            : '审批记录'
        }
      >
        <ApprovalHistory records={approvals} />
      </Card>
      <Card title="关联隐患">
        <PermitHazards hazards={hazards} />
      </Card>
      {user.roleCode === 'APPROVER' && p.status === 'PENDING' && (
        <Card title="现场检查与审批">
          <ApprovalForm
            key={id}
            pending={busy}
            error={approval.error}
            cannotApprove={reason}
            onSubmit={(input) => approval.mutate(input)}
          />
        </Card>
      )}
      {editing && editable && (
        <PermitEditModal
          permit={p}
          pending={mutation.isPending}
          error={mutation.error}
          onCancel={() => setEditing(false)}
          onSubmit={(input) => mutation.mutate({ type: 'edit', id, input })}
        />
      )}
    </Space>
  );
}
