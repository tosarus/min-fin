import React from 'react';
import { AutoComplete } from 'antd';
import { findNames } from './suggestions';

interface DescriptionInputProps {
  error?: string;
  id: string;
  /** Descriptions to suggest, the best ones first. */
  names: string[];
  /** Descriptions to search as well, once something is typed. */
  otherNames: string[];
  value: string;
  onBlur: (e: React.FocusEvent) => void;
  onChange: (value: string) => void;
  /** A suggestion was chosen. */
  onSelect: (value: string) => void;
}

/** Any text can be typed. Suggestions are only taken with a click, or with the arrow keys and Enter. */
export const DescriptionInput = ({
  error,
  id,
  names,
  otherNames,
  value,
  onBlur,
  onChange,
  onSelect,
}: DescriptionInputProps) => (
  <AutoComplete
    // without it, browsers show their own list of earlier texts on top
    autoComplete="off"
    defaultActiveFirstOption={false}
    id={id}
    onBlur={onBlur}
    onChange={(text) => onChange(text.trimStart())}
    onSelect={(text) => onSelect(text.trimStart())}
    // without the space, a name that starts with the typed text gets active, and Tab or Enter replaces the text with it
    options={findNames(names, otherNames, value).map((name) => ({ label: name, value: ` ${name}` }))}
    placeholder={error}
    status={error ? 'error' : undefined}
    value={value}
  />
);
