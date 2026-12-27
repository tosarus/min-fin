import React, { useMemo, useState } from 'react';
import { Button } from 'antd';
import { DownOutlined, RightOutlined, UpOutlined } from '@ant-design/icons';
import { AmountSpan, FlexLink, FloatingButton, Title, useToggle } from '../../common';
import { Account, AccountType, getAssetAccountTypes, getBudgetAccountTypes } from '../../types';
import { fromTransaction, TransactionEditor } from '../Contract';
import { Links } from '../listViews';
import { accountTypeName, getTotalForAccounts, sortAccounts } from '../utils';
import styles from './PhoneAccountList.module.css';

interface PhoneAccountListProps {
  accounts: Account[];
  onAdd: (type: AccountType) => void;
}

interface GroupProps extends PhoneAccountListProps {
  type: AccountType;
}

const AssetGroup = ({ accounts, type, onAdd }: GroupProps) => {
  const items = sortAccounts(accounts, type);
  return (
    <section>
      <div className={styles.groupHeader}>
        <h3>{accountTypeName(type, true)}</h3>
        <Button onClick={() => onAdd(type)} type="link">
          Add
        </Button>
      </div>
      {items.length > 0 && (
        <div className={styles.card}>
          {items.map((acc) => (
            <FlexLink key={acc.id} className={styles.row} href={Links.accountsView(acc.id)}>
              <span>{acc.name}</span>
              <AmountSpan amount={acc.balance} />
            </FlexLink>
          ))}
        </div>
      )}
    </section>
  );
};

const CategoryGroup = ({ accounts, type, onAdd }: GroupProps) => {
  const [open, toggleOpen] = useToggle(false);
  return (
    <>
      <button aria-expanded={open} className={styles.row} onClick={() => toggleOpen()} type="button">
        {accountTypeName(type, true)}
        {open ? <UpOutlined /> : <DownOutlined />}
      </button>
      {open && (
        <>
          {sortAccounts(accounts, type).map((acc) => (
            <FlexLink key={acc.id} className={`${styles.row} ${styles.nested}`} href={Links.accountsView(acc.id)}>
              {acc.name}
            </FlexLink>
          ))}
          <button className={`${styles.row} ${styles.nested} ${styles.add}`} onClick={() => onAdd(type)} type="button">
            Add category
          </button>
        </>
      )}
    </>
  );
};

export const PhoneAccountList = ({ accounts, onAdd }: PhoneAccountListProps) => {
  const [isAdding, setAdding] = useState(false);
  const total = useMemo(() => getTotalForAccounts(accounts, ...getAssetAccountTypes()), [accounts]);

  return (
    <>
      <Title>Accounts</Title>
      <FlexLink className={`${styles.card} ${styles.total}`} href={Links.transactions()}>
        <span>
          <span className={styles.label}>Net Worth</span>
          <AmountSpan amount={total} />
        </span>
        <span className={styles.all}>
          All transactions <RightOutlined />
        </span>
      </FlexLink>
      {getAssetAccountTypes().map((type) => (
        <AssetGroup key={type} accounts={accounts} type={type} onAdd={onAdd} />
      ))}
      <div className={`${styles.card} ${styles.categories}`}>
        {getBudgetAccountTypes().map((type) => (
          <CategoryGroup key={type} accounts={accounts} type={type} onAdd={onAdd} />
        ))}
      </div>
      <FloatingButton onClick={() => setAdding(true)}>Transaction</FloatingButton>
      {isAdding && <TransactionEditor contract={fromTransaction({})} onClose={() => setAdding(false)} />}
    </>
  );
};
