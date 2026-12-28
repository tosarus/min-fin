import React, { useCallback, useState } from 'react';
import { Button, Modal } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { useCloseOnBack, useIsPhone } from '../../common';
import { Actions, Selectors } from '../../store';
import { Workbook } from '../../types';
import { EmailField } from './EmailField';
import styles from './Settings.module.css';

interface ShareDialogProps {
  workbook: Workbook;
  onClose: () => void;
}

/** The people a workbook is shared with. Every change is saved right away. */
export const ShareDialog = ({ workbook, onClose }: ShareDialogProps) => {
  const { id, name, owner, users } = workbook;
  const profile = useSelector(Selectors.profile);
  const dispatch = useDispatch();
  const [round, setRound] = useState(0);
  const handleAdded = useCallback(() => setRound((old) => old + 1), []);
  useCloseOnBack(useIsPhone(), onClose);

  return (
    <Modal footer={<Button onClick={onClose}>Close</Button>} onCancel={onClose} open title={`Share "${name}"`} width={520}>
      <p>
        Everybody you add can change everything in this workbook: accounts, transactions and budgets. Only you can rename,
        remove or share it.
      </p>
      <div className={styles.list}>
        {users.map((user) => (
          <div key={user.email} className={styles.item}>
            <div className={styles.itemName}>
              {user.name}
              {user.name !== user.email && <div className={styles.note}>{user.email}</div>}
              {!user.allowed && (
                <div className={styles.waiting}>
                  {profile?.is_admin ? 'New to Min Fin, approve them under Users' : 'Waiting until an admin approves them'}
                </div>
              )}
            </div>
            <Button
              className={styles.atEnd}
              aria-label={`Stop sharing with ${user.name}`}
              danger
              onClick={() => dispatch(Actions.unshareWorkbook({ id, email: user.email }))}
              type="text">
              Remove
            </Button>
          </div>
        ))}
      </div>
      <EmailField
        // an empty field for the next one
        key={round}
        buttonText="Share"
        emails={[owner, ...users.map(({ email }) => email)]}
        label="Google email"
        note="Tell them yourself, because no email is sent."
        onAdd={(email) => dispatch(Actions.shareWorkbook({ id, email }))}
        onAdded={handleAdded}
      />
    </Modal>
  );
};
