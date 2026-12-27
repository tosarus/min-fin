import React, { useState } from 'react';
import { Input } from 'antd';
import styles from './EditableString.module.css';

interface EditableStringProps {
  editing?: boolean;
  name: string;
  value: string;
  onCancel?: () => void;
  onChanged: (value: string) => void;
}

/** A text that turns into a field when it's clicked. Enter saves, Escape or leaving the field cancels. */
export const EditableString = ({ editing = false, name, value, onCancel, onChanged }: EditableStringProps) => {
  const [edited, setEdited] = useState(editing ? value : undefined);

  const handleCancel = () => {
    setEdited(undefined);
    onCancel?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && edited !== undefined) {
      e.preventDefault();
      setEdited(undefined);
      onChanged(edited);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  };

  return edited === undefined ? (
    <button className={styles.text} onClick={() => setEdited(value)} title="Click to edit" type="button">
      {value}
    </button>
  ) : (
    <Input
      aria-label={name}
      autoFocus
      onBlur={handleCancel}
      onChange={(e) => setEdited(e.target.value)}
      onKeyDown={handleKeyDown}
      placeholder={name}
      value={edited}
    />
  );
};
