import React, { useEffect, useState } from 'react';
import { Button, Modal } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import styles from './EditorDialog.module.css';
import { RemoveDialog } from './RemoveDialog';
import { useCloseOnBack } from './useCloseOnBack';
import { useIsPhone } from './useMediaQuery';

interface Removal {
  /** What happens to the data. It's shown before anything is removed. */
  text: string;
  title: string;
  onRemove: () => void;
}

interface EditorDialogProps {
  canSubmit: boolean;
  children: React.ReactNode;
  /** Adds a button for removing, which asks first. */
  removal?: Removal;
  /** Text of the main button. */
  submitText?: string;
  title: string;
  onClose: () => void;
  onSubmit: () => void;
}

/** The fields are placed in two columns, a wide and a narrow one. On a phone it's one column on the full screen. */
export const EditorDialog = ({
  canSubmit,
  children,
  removal,
  submitText = 'Save',
  title,
  onClose,
  onSubmit,
}: EditorDialogProps) => {
  const isPhone = useIsPhone();
  const [removing, setRemoving] = useState(false);
  useCloseOnBack(isPhone, () => {
    if (removing) {
      // only the question closes, and the editor gets its history entry back
      window.history.pushState({ ...window.history.state, dialog: true }, '');
      setRemoving(false);
    } else {
      onClose();
    }
  });

  // closing returns to the same place, so that a keyboard can go on from there
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (opener instanceof HTMLElement) {
        opener.focus({ preventScroll: true });
      }
    },
    [opener]
  );

  const save = (
    <Button block={isPhone} disabled={!canSubmit} onClick={onSubmit} type="primary">
      {submitText}
    </Button>
  );
  const remove = removal && (
    <Button className={styles.remove} danger onClick={() => setRemoving(true)} type="text">
      Remove
    </Button>
  );

  return (
    <>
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
      {removal && (
        <RemoveDialog onCancel={() => setRemoving(false)} onRemove={removal.onRemove} open={removing} title={removal.title}>
          {removal.text}
        </RemoveDialog>
      )}
    </>
  );
};
