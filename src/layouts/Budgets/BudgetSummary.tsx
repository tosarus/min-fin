import React from 'react';
import { AmountSpan } from '../../common';
import { AccountType, BudgetAccount } from '../../types';
import { calculateSum, negateAmount } from '../utils';
import { BudgetAmounts } from './BudgetAmounts';
import styles from './BudgetSummary.module.css';

interface BudgetSummaryProps {
  type: AccountType;
  totals: Map<string, string>;
  tagged: Map<string, string>;
  budgets: BudgetAccount[];
}

export const BudgetSummary = ({ type, totals, tagged, budgets }: BudgetSummaryProps) => {
  const isIncome = type === AccountType.Income;
  const planned = calculateSum(budgets.map((b) => b.amount));
  const plannedIds = new Set(budgets.map((b) => b.account_id));
  const actual = calculateSum([...totals.entries()].filter((entry) => plannedIds.has(entry[0])).map((entry) => entry[1]));
  const extraTotals = [...totals.entries()].filter((entry) => !plannedIds.has(entry[0]));
  const extra = calculateSum(extraTotals.map((entry) => entry[1]));

  return (
    <div className={styles.summary}>
      <h2>{isIncome ? 'Income' : 'Spending'}</h2>
      <div className={styles.total}>
        <BudgetAmounts amount={isIncome ? actual : negateAmount(actual)} budgeted={planned} />
      </div>
      {extraTotals.length > 0 && (
        <div className={styles.line}>
          Unplanned: <AmountSpan amount={extra} />
        </div>
      )}
      {Array.from(tagged, ([tag, amount]) => (
        <div key={tag} className={styles.line}>
          {tag}: <AmountSpan amount={amount} noColor />
        </div>
      ))}
    </div>
  );
};
