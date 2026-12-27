import React from 'react';
import { Button } from 'antd';
import { PlusCircleOutlined } from '@ant-design/icons';
import { AmountSpan, RoundedLink, useToggle } from '../../common';
import { Account, AccountType } from '../../types';
import { Links } from '../listViews';
import { sortAccounts } from '../utils';
import group from './BudgetGroup.module.css';
import styles from './BudgetSuggestions.module.css';

interface BudgetSuggestionsProps {
  accounts: Account[];
  type: AccountType;
  totals: Map<string, string>;
  month: string;
  onPlan: (accountId: string, amount: string) => void;
}

export const BudgetSuggestions = ({ accounts, totals, type, month, onPlan }: BudgetSuggestionsProps) => {
  const [open, toggleOpen] = useToggle(false);

  return (
    <>
      <Button aria-expanded={open} className={group.action} onClick={() => toggleOpen()} type="link">
        {open ? 'Hide unplanned' : 'Show unplanned'}
      </Button>
      {open &&
        sortAccounts(accounts, type).map((acc) => (
          <div key={acc.id} className={styles.line}>
            <RoundedLink className={styles.name} href={Links.accountsViewMonth(acc.id, month)}>
              <span>{acc.name}</span>
              <AmountSpan amount={totals.get(acc.id)!} />
            </RoundedLink>
            <Button
              aria-label={`Plan ${acc.name}`}
              icon={<PlusCircleOutlined />}
              onClick={() => onPlan(acc.id, totals.get(acc.id)!)}
              title="Plan this category"
              type="link"
            />
          </div>
        ))}
      {open &&
        // they are in the total, but have no page and can't be planned
        sortAccounts(accounts, AccountType.Removed).map((acc) => (
          <div key={acc.id} className={styles.line}>
            <div className={`${styles.name} ${styles.removed}`}>
              <span>{acc.name} (removed)</span>
              <AmountSpan amount={totals.get(acc.id)!} />
            </div>
          </div>
        ))}
    </>
  );
};
