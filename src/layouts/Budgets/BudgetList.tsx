import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { AmountSpan, RoundedLink } from '../../common';
import { Selectors } from '../../store';
import { Account, AccountType, BudgetAccount } from '../../types';
import { Links } from '../listViews';
import { fractionOfMonth, positiveAmount } from '../utils';
import styles from './BudgetList.module.css';
import { BudgetProgress } from './BudgetProgress';

interface BudgetListProps {
  budgets: BudgetAccount[];
  totals: Map<string, string>;
  month: string;
  onEdit: (budget: BudgetAccount) => void;
}

export const BudgetList = ({ budgets, totals, month, onEdit }: BudgetListProps) => {
  const accountMap = useSelector(Selectors.currentAccountMap);
  const sortedBudgets = useMemo(() => sortBudgets(budgets, accountMap), [budgets, accountMap]);

  return sortedBudgets.map((budget) => {
    const total = totals.get(budget.account_id) ?? '0';
    return (
      <div key={budget.id} className={styles.budget}>
        <div className={styles.line}>
          <RoundedLink className={styles.name} href={Links.accountsViewMonth(budget.account_id, month)}>
            {getBudgetName(budget, accountMap)}
          </RoundedLink>
          <button className={styles.amounts} onClick={() => onEdit(budget)} title="Edit budget" type="button">
            <AmountSpan noColor amount={positiveAmount(total)} />
            {' of '}
            <AmountSpan noColor amount={budget.amount} />
          </button>
        </div>
        <BudgetProgress
          current={total}
          budgeted={budget.amount}
          income={accountMap.get(budget.account_id)?.type === AccountType.Income}
          fraction={fractionOfMonth(budget.month)}
        />
      </div>
    );
  });
};

function sortBudgets(budgets: BudgetAccount[], accMap: Map<string, Account>) {
  return [...budgets].sort((a, b) => getBudgetName(a, accMap).localeCompare(getBudgetName(b, accMap)));
}

function getBudgetName(budget: BudgetAccount, accMap: Map<string, Account>) {
  return accMap.get(budget.account_id)?.name ?? '';
}
