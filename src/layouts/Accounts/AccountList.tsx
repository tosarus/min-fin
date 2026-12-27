import React, { useMemo } from 'react';
import { AmountSpan, RoundedLink } from '../../common';
import { Account, AccountType, getAssetAccountTypes, getPublicAccountTypes } from '../../types';
import { Links } from '../listViews';
import { getTotalForAccounts } from '../utils';
import styles from './AccountList.module.css';
import { AccountListGroup } from './AccountListGroup';

interface AccountListProps {
  accounts: Account[];
  onAdd: (type: AccountType) => void;
}

/** The column on the left. On a phone it's PhoneAccountList. */
export const AccountList = ({ accounts, onAdd }: AccountListProps) => {
  const total = useMemo(() => getTotalForAccounts(accounts, ...getAssetAccountTypes()), [accounts]);

  return (
    <div className={styles.list}>
      <h2>Accounts</h2>
      <RoundedLink className={`${styles.item} ${styles.total}`} href={Links.accounts()}>
        <span>Net Worth</span>
        <AmountSpan amount={total} />
      </RoundedLink>
      {getPublicAccountTypes().map((type) => (
        <AccountListGroup key={type} accounts={accounts} type={type} onAdd={onAdd} />
      ))}
    </div>
  );
};
