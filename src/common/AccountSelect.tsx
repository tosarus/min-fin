import React, { useState } from 'react';
import { Select } from 'antd';
import { useSelector } from 'react-redux';
import { accountTypeName } from '../layouts/utils/accountUtils';
import { Selectors } from '../store';
import { AccountType } from '../types';

interface AccountSelectProps {
  disabled?: boolean;
  /** Adds an option for no account, with an empty value. */
  emptyText?: string;
  error?: string;
  id: string;
  /** Ids of the accounts, in the order to show them. */
  options: string[];
  value?: string;
  onChange: (value: string) => void;
}

/** Selects an account or a category. Typing in the field searches by name. */
export const AccountSelect = ({ disabled, emptyText, error, id, options, value, onChange }: AccountSelectProps) => {
  const accountMap = useSelector(Selectors.currentAccountMap);
  const [search, setSearch] = useState('');

  const groups = new Map<AccountType | undefined, { label: string; value: string }[]>();
  options.forEach((accountId) => {
    const account = accountMap.get(accountId);
    const group = groups.get(account?.type) ?? [];
    groups.set(account?.type, [...group, { label: account?.name ?? '', value: accountId }]);
  });

  return (
    <Select
      // without it, browsers show their own list of earlier texts on top
      autoComplete="off"
      // otherwise Tab selects the first account of the open list although nothing was typed
      defaultActiveFirstOption={search !== ''}
      disabled={disabled}
      id={id}
      // the account of a transaction can be a removed one, which isn't among the options
      labelRender={({ value }) => accountMap.get(String(value))?.name ?? emptyText ?? ''}
      onChange={onChange}
      options={[
        ...(emptyText ? [{ label: emptyText, value: '' }] : []),
        ...[...groups].map(([type, accounts]) => ({ label: accountTypeName(type, true), options: accounts })),
      ]}
      placeholder={error}
      showSearch={{ onSearch: setSearch, optionFilterProp: 'label' }}
      status={error && !disabled ? 'error' : undefined}
      value={value || (emptyText ? '' : undefined)}
    />
  );
};
