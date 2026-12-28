import React from 'react';
import { Modal } from 'antd';

interface RemoveDialogProps {
  /** Text of the button, by default "Remove". */
  actionText?: string;
  /** What happens to the data. */
  children: React.ReactNode;
  open: boolean;
  title: string;
  onCancel: () => void;
  onRemove: () => void;
}

/** Asks before something is removed. Cancel has the focus, so that Enter doesn't remove anything by accident. */
export const RemoveDialog = ({ actionText = 'Remove', children, open, title, onCancel, onRemove }: RemoveDialogProps) => (
  <Modal
    cancelButtonProps={{ autoFocus: true }}
    closable={false}
    // otherwise Cancel has the focus only the first time
    destroyOnHidden
    okButtonProps={{ danger: true }}
    okText={actionText}
    onCancel={onCancel}
    onOk={onRemove}
    open={open}
    title={title}
    width={440}>
    {children}
  </Modal>
);
