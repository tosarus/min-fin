import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { RoundedLink } from '../../common';
import { Selectors } from '../../store';
import { Account, AccountType, BudgetAccount } from '../../types';
import { Links } from '../listViews';
import { fractionOfMonth, isFutureMonth, negateAmount } from '../utils';
import { BudgetAmounts } from './BudgetAmounts';
import styles from './BudgetList.module.css';
import { BudgetProgress } from './BudgetProgress';
import { getBudgetProgress } from './progress';

interface BudgetListProps {
  budgets: BudgetAccount[];
  totals: Map<string, string>;
  type: AccountType;
  month: string;
  onEdit: (budget: BudgetAccount) => void;
}

export const BudgetList = ({ budgets, totals, type, month, onEdit }: BudgetListProps) => {
  const accountMap = useSelector(Selectors.currentAccountMap);
  const sortedBudgets = useMemo(() => sortBudgets(budgets, accountMap), [budgets, accountMap]);
  const isIncome = type === AccountType.Income;
  const fraction = fractionOfMonth(month);

  return sortedBudgets.map((budget) => {
    const total = totals.get(budget.account_id) ?? '$0.00';
    const amount = isIncome ? total : negateAmount(total);
    const progress = getBudgetProgress(amount, budget.amount, isIncome, fraction, isFutureMonth(month));
    return (
      <div key={budget.id} className={styles.budget}>
        <div className={styles.line}>
          <RoundedLink className={styles.name} href={Links.accountsViewMonth(budget.account_id, month)}>
            {getBudgetName(budget, accountMap)}
          </RoundedLink>
          <button className={styles.edit} onClick={() => onEdit(budget)} title="Edit budget" type="button">
            <BudgetAmounts amount={amount} budgeted={budget.amount} isBad={progress.status === 'bad'} />
          </button>
        </div>
        <BudgetProgress {...progress} fraction={fraction} />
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
