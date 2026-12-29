import React from 'react';
import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import styles from './SearchField.module.css';

interface SearchFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Searches while typing. Escape clears the field. */
export const SearchField = ({ label, value, onChange }: SearchFieldProps) => (
  <Input
    allowClear
    aria-label={label}
    autoComplete="off"
    className={styles.search}
    enterKeyHint="search"
    onChange={(e) => onChange(e.target.value)}
    onKeyDown={(e) => {
      if (e.key === 'Escape') {
        onChange('');
      }
    }}
    // there's nothing left to do, so a phone can hide its keyboard
    onPressEnter={(e) => e.currentTarget.blur()}
    placeholder="Search"
    prefix={<SearchOutlined />}
    value={value}
  />
);
