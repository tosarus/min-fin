import React, { useEffect, useState } from 'react';
import { Button, Input } from 'antd';
import { useDispatch } from 'react-redux';
import { Actions } from '../../store';
import { UserInfo } from '../../types';
import styles from './Settings.module.css';

interface InvitationFieldProps {
  userList: UserInfo[];
  onClose: () => void;
}

/** The email of a new user. It stays open until the server has added the user, so a refused email can be corrected. */
export const InvitationField = ({ userList, onClose }: InvitationFieldProps) => {
  const dispatch = useDispatch();
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string>();
  const email = text.trim().toLowerCase();
  const isListed = (address?: string) => userList.some((user) => user.email.toLowerCase() === address);
  const isAdded = isListed(sent);

  useEffect(() => {
    if (isAdded) {
      onClose();
    }
  }, [isAdded, onClose]);

  const canAdd = !!email && !isListed(email);

  const handleAdd = () => {
    if (canAdd) {
      setSent(email);
      dispatch(Actions.inviteUser(email));
    }
  };

  return (
    <div className={styles.invitation}>
      <div className={styles.invitationField}>
        <Input
          aria-label="Google email of the new user"
          autoCapitalize="none"
          autoComplete="off"
          autoFocus
          inputMode="email"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && onClose()}
          onPressEnter={handleAdd}
          placeholder="Google email of the new user"
          value={text}
        />
        <Button disabled={!canAdd} onClick={handleAdd} type="primary">
          Add
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </div>
      <div className={styles.note}>
        {isListed(email) && !isAdded ? `${email} is already in the list.` : 'Tell them yourself, because no email is sent.'}
      </div>
    </div>
  );
};
