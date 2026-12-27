import React from 'react';
import { Button, Modal } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import styles from './EditorDialog.module.css';
import { useCloseOnBack } from './useCloseOnBack';
import { useIsPhone } from './useMediaQuery';

interface EditorDialogProps {
  canSubmit: boolean;
  children: React.ReactNode;
  title: string;
  onClose: () => void;
  onRemove?: () => void;
  onSubmit: () => void;
}

/** The fields are placed in two columns, a wide and a narrow one. On a phone it's one column on the full screen. */
export const EditorDialog = ({ canSubmit, children, title, onClose, onRemove, onSubmit }: EditorDialogProps) => {
  const isPhone = useIsPhone();
  useCloseOnBack(isPhone, onClose);

  const save = (
    <Button block={isPhone} disabled={!canSubmit} onClick={onSubmit} type="primary">
      Save
    </Button>
  );
  const remove = onRemove && (
    <Button className={styles.remove} danger onClick={onRemove} type="text">
      Remove
    </Button>
  );

  return (
    <Modal
      classNames={
        isPhone
          ? { body: styles.phoneBody, container: styles.phoneContainer, footer: styles.phoneFooter, wrapper: styles.phone }
          : undefined
      }
      closable={false}
      footer={
        isPhone ? (
          save
        ) : (
          <div className={styles.footer}>
            {remove}
            {save}
            <Button onClick={onClose}>Cancel</Button>
          </div>
        )
      }
      onCancel={onClose}
      open
      title={
        isPhone ? (
          <div className={styles.phoneTitle}>
            <Button aria-label="Cancel" icon={<CloseOutlined />} onClick={onClose} type="text" />
            {title}
            {remove}
          </div>
        ) : (
          title
        )
      }
      width={600}>
      <div className={styles.fields}>{children}</div>
    </Modal>
  );
};
