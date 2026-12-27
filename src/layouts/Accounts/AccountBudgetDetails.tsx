import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Figures } from '../../common';
import { Selectors } from '../../store';
import { Account, AccountType } from '../../types';
import { calculateExpenses, calculateSum, calculateTaggedExpenses, negateAmount, sameMonthFilter } from '../utils';
import styles from './Accounts.module.css';

export const AccountBudgetDetails = ({ account, month }: { account: Account; month?: string }) => {
  const budgets = useSelector(Selectors.currentBudgets) ?? [];
  const cashFlows = useSelector(Selectors.currentCashFlows) ?? [];
  const totalExpenses = useMemo(() => calculateExpenses(cashFlows, account, month), [account, cashFlows, month]);
  const plannedExpenses = useMemo(
    () =>
      calculateSum(
        budgets
          .filter(sameMonthFilter(month))
          .filter((b) => b.account_id === account.id)
          .map((b) => b.amount)
      ),
    [account, budgets, month]
  );
  const totalTagged = useMemo(() => calculateTaggedExpenses(cashFlows, account, month), [account, cashFlows, month]);
  const isIncome = account.type === AccountType.Income;

  if (!month) {
    return <Figures items={[{ label: 'This year', amount: totalExpenses }]} />;
  }

  return (
    <>
      <Figures
        items={[
          { label: 'Total', amount: totalExpenses },
          { label: 'Planned', amount: isIncome ? plannedExpenses : negateAmount(plannedExpenses) },
        ]}
      />
      {totalTagged.size > 0 && (
        <div className={styles.tags}>
          <Figures equal items={Array.from(totalTagged, ([label, amount]) => ({ label, amount }))} />
        </div>
      )}
    </>
  );
};
