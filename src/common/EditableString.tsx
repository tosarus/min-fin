import React, { useState } from 'react';
import { Input } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import styles from './EditableString.module.css';

interface EditableStringProps {
  editing?: boolean;
  name: string;
  value: string;
  onCancel?: () => void;
  onChanged: (value: string) => void;
}

/** A text that turns into a field when it's clicked. Enter saves, Escape or leaving the field cancels. An empty text isn't saved. */
export const EditableString = ({ editing = false, name, value, onCancel, onChanged }: EditableStringProps) => {
  const [edited, setEdited] = useState(editing ? value : undefined);

  const handleCancel = () => {
    setEdited(undefined);
    onCancel?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && edited !== undefined) {
      e.preventDefault();
      const text = edited.trim();
      if (!text || text === value) {
        handleCancel();
      } else {
        setEdited(undefined);
        onChanged(text);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  };

  return edited === undefined ? (
    <button className={styles.text} onClick={() => setEdited(value)} title="Click to edit" type="button">
      <span>{value}</span>
      <EditOutlined />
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
