import React, { useMemo } from 'react';
import { Button } from 'antd';
import { useSelector } from 'react-redux';
import { Selectors } from '../../store';
import { AccountType, BudgetAccount, CashFlow, TransactionType } from '../../types';
import page from '../Page.module.css';
import { calculateTagged, calculateTotals } from '../utils';
import styles from './BudgetGroup.module.css';
import { BudgetList } from './BudgetList';
import { BudgetSuggestions } from './BudgetSuggestions';
import { BudgetSummary } from './BudgetSummary';

interface BudgetGroupProps {
  budgets: BudgetAccount[];
  cashFlows: CashFlow[];
  type: AccountType;
  month: string;
  onEdit: (budget: BudgetAccount) => void;
  onPlan: (accountId: string, amount: string) => void;
  onCopy: (type: AccountType) => void;
}

export const BudgetGroup = ({ budgets, cashFlows, type, month, onEdit, onPlan, onCopy }: BudgetGroupProps) => {
  const accountMap = useSelector(Selectors.currentAccountMap);
  const planned = budgets.filter((b) => accountMap.get(b.account_id)?.type === type);
  const flows = useMemo(() => {
    const transType = type === AccountType.Income ? TransactionType.Income : TransactionType.Expense;
    return cashFlows.filter((flow) => flow.type === transType);
  }, [cashFlows, type]);
  const totals = useMemo(() => calculateTotals(flows), [flows]);
  const tagged = useMemo(() => calculateTagged(flows), [flows]);

  const plannedIds = new Set(planned.map((b) => b.account_id));
  const unplanned = [...totals.keys()].filter((id) => !plannedIds.has(id)).map((id) => accountMap.get(id)!);

  return (
    <section className={`${page.card} ${styles.group}`}>
      <BudgetSummary type={type} budgets={planned} totals={totals} tagged={tagged} />
      <div className={styles.budgets}>
        <BudgetList budgets={planned} month={month} totals={totals} type={type} onEdit={onEdit} />
        {planned.length === 0 && (
          <Button className={styles.action} onClick={() => onCopy(type)} type="link">
            Copy budgets from previous month?
          </Button>
        )}
        {unplanned.length > 0 && (
          <BudgetSuggestions accounts={unplanned} month={month} totals={totals} type={type} onPlan={onPlan} />
        )}
      </div>
    </section>
  );
};
