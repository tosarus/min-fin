import React, { useState } from 'react';
import { Select } from 'antd';

interface TagsSelectProps {
  id: string;
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
}

const sanitizeTag = (tag: string) => tag.replace(/[^a-zA-Z0-9 ]/g, '').trim();

/** Adds a tag with Enter. A typed tag is also added when the field loses the focus. */
export const TagsSelect = ({ id, options, value, onChange }: TagsSelectProps) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const handleChange = (tags: string[]) => {
    onChange([...new Set(tags.map(sanitizeTag).filter(Boolean))]);
    setSearch('');
    setOpen(false);
  };

  return (
    <Select
      // otherwise Tab adds the first tag of the open list although nothing was typed
      defaultActiveFirstOption={search !== ''}
      id={id}
      mode="tags"
      onChange={handleChange}
      onOpenChange={setOpen}
      open={open}
      options={options.map((tag) => ({ label: tag, value: tag }))}
      placeholder="Type a tag and press Enter"
      showSearch={{ onSearch: setSearch, searchValue: search }}
      value={value}
    />
  );
};
