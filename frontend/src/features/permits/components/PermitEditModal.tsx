import { Modal } from 'antd';
import { PermitForm } from './PermitForm';
import type { Permit, EditablePermitInput } from '../types';

export function PermitEditModal(props: {
  permit: Permit;
  pending: boolean;
  error: Error | null;
  onCancel: () => void;
  onSubmit: (input: EditablePermitInput) => void;
}) {
  return (
    <Modal
      open
      centered
      width={760}
      title="编辑申请"
      footer={null}
      onCancel={props.onCancel}
      closable={!props.pending}
      keyboard={!props.pending}
      mask={{ closable: false }}
    >
      <PermitForm mode="edit" {...props} />
    </Modal>
  );
}
