import React from 'react';
import { Button } from 'antd';
import { useSelector } from 'react-redux';
import { PlusOutlined } from '@ant-design/icons';
import { AmountSpan, Figures, useIsPhone } from '../../common';
import { Selectors } from '../../store';
import { AccountType, BudgetAccount } from '../../types';
import page from '../Page.module.css';
import { calculateSum, formatMonth, negateAmount } from '../utils';
import styles from './Budgets.module.css';

interface BudgetPlanningInfoProps {
  budgets: BudgetAccount[];
  month: string;
  onAdd: () => void;
}

/** What the plan adds up to: a sentence on a computer, three amounts on a phone. */
export const BudgetPlanningInfo = ({ budgets, month, onAdd }: BudgetPlanningInfoProps) => {
  const accountMap = useSelector(Selectors.currentAccountMap);
  const isPhone = useIsPhone();

  const sumOf = (type: AccountType) =>
    calculateSum(budgets.filter((b) => accountMap.get(b.account_id)?.type === type).map((b) => b.amount));
  const income = sumOf(AccountType.Income);
  const spending = negateAmount(sumOf(AccountType.Expense));
  const balance = calculateSum([income, spending]);

  const nothing = budgets.length === 0 && `Nothing planned in ${formatMonth(month)}`;

  if (isPhone) {
    return (
      <div className={`${page.card} ${styles.figures}`}>
        {nothing || (
          <Figures
            equal
            items={[
              { label: 'Planned income', amount: income },
              { label: 'Spending', amount: spending },
              { label: 'Expected', amount: balance },
            ]}
          />
        )}
      </div>
    );
  }

  return (
    <div className={styles.info}>
      <p>
        {nothing || (
          <>
            Planned income <AmountSpan amount={income} /> and spending <AmountSpan amount={spending} /> gives expected{' '}
            {balance.includes('-') ? 'losses' : 'profits'} of <AmountSpan amount={balance} /> in {formatMonth(month)}
          </>
        )}
      </p>
      <Button icon={<PlusOutlined />} onClick={onAdd} type="primary">
        Add category
      </Button>
    </div>
  );
};
