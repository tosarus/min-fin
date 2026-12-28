import React, { useState } from 'react';
import { Select } from 'antd';
import styles from './TagsSelect.module.css';

interface TagsSelectProps {
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
}

const sanitizeTag = (tag: string) => tag.replace(/[^a-zA-Z0-9 ]/g, '').trim();

/** Has no label, the empty field shows "Tags". Adds a tag with Enter. A typed tag is also added when the field loses the focus. */
export const TagsSelect = ({ options, value, onChange }: TagsSelectProps) => {
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const handleChange = (tags: string[]) => {
    onChange([...new Set(tags.map(sanitizeTag).filter(Boolean))]);
    setSearch('');
    setOpen(false);
  };

  return (
    <Select
      aria-label="Tags"
      // without it, browsers show their own list of earlier texts on top
      autoComplete="off"
      className={styles.tags}
      // otherwise Tab adds the first tag of the open list although nothing was typed
      defaultActiveFirstOption={search !== ''}
      mode="tags"
      onBlur={() => setFocused(false)}
      onChange={handleChange}
      onFocus={() => setFocused(true)}
      onOpenChange={setOpen}
      open={open}
      options={options.map((tag) => ({ label: tag, value: tag }))}
      placeholder={focused ? "Press 'Enter' to add" : 'Tags'}
      showSearch={{ onSearch: setSearch, searchValue: search }}
      suffixIcon={null}
      value={value}
      variant="underlined"
    />
  );
};
