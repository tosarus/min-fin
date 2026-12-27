import React, { useMemo, useState } from 'react';
import { Button } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { Actions, Selectors } from '../../store';
import { Account } from '../../types';
import { AccountEditor } from '../Accounts/AccountEditor';
import { accountTypeName, getRemovedAccounts, RemovedAccount } from '../utils';
import { Section } from './Section';
import styles from './Settings.module.css';

const describe = ({ transactionCount, type }: RemovedAccount) => {
  const name = type ? accountTypeName(type) : 'Account';
  return `${name} · ${transactionCount} ${transactionCount === 1 ? 'transaction' : 'transactions'}`;
};

/** Removed accounts and categories of the active workbook. It's hidden when there are none. */
export const RemovedAccountList = () => {
  const accounts = useSelector(Selectors.currentAccounts);
  const budgets = useSelector(Selectors.currentBudgets);
  const transactions = useSelector(Selectors.currentTransactions);
  const workbook = useSelector(Selectors.activeWorkbook);
  const dispatch = useDispatch();
  const [restored, setRestored] = useState<Partial<Account>>();
  const removed = useMemo(
    () => getRemovedAccounts(accounts ?? [], transactions ?? [], budgets ?? []),
    [accounts, budgets, transactions]
  );

  const handleRestore = (account: Partial<Account>) => {
    if (workbook) {
      dispatch(Actions.restoreAccount({ workbookId: workbook.id, account }));
    }
    setRestored(undefined);
  };

  if (removed.length === 0) {
    return null;
  }

  return (
    <Section title="Removed accounts">
      {restored && (
        <AccountEditor account={restored} onClose={() => setRestored(undefined)} onSubmit={handleRestore} restoring />
      )}
      <div className={styles.list}>
        {removed.map((item) => (
          <div key={item.account.id} className={styles.removed}>
            <div className={styles.removedName}>
              {item.account.name}
              <div className={styles.note}>{describe(item)}</div>
            </div>
            <Button onClick={() => setRestored({ ...item.account, type: item.type })} type="link">
              Restore
            </Button>
          </div>
        ))}
      </div>
    </Section>
  );
};
