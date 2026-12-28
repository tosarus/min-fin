import React, { useEffect, useState } from 'react';
import { Button, Input } from 'antd';
import { useSelector } from 'react-redux';
import { Selectors } from '../../store';
import styles from './Settings.module.css';

interface EmailFieldProps {
  buttonText: string;
  /** Emails that are already added. */
  emails: string[];
  label: string;
  note: string;
  onAdd: (email: string) => void;
  /** The email that was sent with onAdd is among the emails now. */
  onAdded: () => void;
  onCancel?: () => void;
}

/** Adds a user by email. The text stays until the server has accepted it, so a refused email can be corrected. */
export const EmailField = ({ buttonText, emails, label, note, onAdd, onAdded, onCancel }: EmailFieldProps) => {
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string>();
  const email = text.trim().toLowerCase();
  const isListed = (address?: string) => emails.some((listed) => listed.toLowerCase() === address);
  const isAdded = isListed(sent);

  useEffect(() => {
    if (isAdded) {
      onAdded();
    }
  }, [isAdded, onAdded]);

  // the page can't be clicked while a request is on its way, but Enter still works and would send the email twice
  const isBusy = useSelector(Selectors.ajaxState).count > 0;
  const canAdd = !isBusy && !!email && !isListed(email);

  const handleAdd = () => {
    if (canAdd) {
      setSent(email);
      onAdd(email);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onCancel?.();
    }
  };

  return (
    <div className={styles.addition}>
      <div className={styles.additionField}>
        <Input
          aria-label={label}
          autoCapitalize="none"
          autoComplete="off"
          autoFocus
          inputMode="email"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPressEnter={handleAdd}
          placeholder={label}
          value={text}
        />
        <Button disabled={!canAdd} onClick={handleAdd} type="primary">
          {buttonText}
        </Button>
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
      </div>
      <div className={styles.note}>{isListed(email) && !isAdded ? `${email} is already in the list.` : note}</div>
    </div>
  );
};
