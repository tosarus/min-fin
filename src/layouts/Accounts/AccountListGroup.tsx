import React from 'react';
import { Button } from 'antd';
import { DownOutlined, RightOutlined } from '@ant-design/icons';
import { AmountSpan, RoundedLink, useToggle } from '../../common';
import { Account, AccountType, getAssetAccountTypes } from '../../types';
import { Links, Routes } from '../listViews';
import { accountTypeName, sortAccounts } from '../utils';
import styles from './AccountList.module.css';

interface AccountListGroupProps {
  accounts: Account[];
  type: AccountType;
  onAdd: (type: AccountType) => void;
}

export const AccountListGroup = ({ accounts, type, onAdd }: AccountListGroupProps) => {
  const isAsset = getAssetAccountTypes().includes(type);
  const [open, toggleOpen] = useToggle(isAsset);

  return (
    <section className={styles.group}>
      <div className={styles.groupHeader}>
        <h3>
          <button aria-expanded={open} onClick={() => toggleOpen()} type="button">
            {accountTypeName(type, true)}
            {open ? <DownOutlined /> : <RightOutlined />}
          </button>
        </h3>
        <Button onClick={() => onAdd(type)} size="small" type="link">
          Add
        </Button>
      </div>
      {open &&
        sortAccounts(accounts, type).map((acc) => (
          <RoundedLink
            key={acc.id}
            className={styles.item}
            href={Links.accountsView(acc.id)}
            route={Routes.AccountsView.replace(':id', acc.id)}>
            <span>{acc.name}</span>
            {isAsset && <AmountSpan amount={acc.balance} />}
          </RoundedLink>
        ))}
    </section>
  );
};
