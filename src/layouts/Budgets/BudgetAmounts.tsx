import React from 'react';
import styles from './BudgetAmounts.module.css';

interface BudgetAmountsProps {
  amount: string;
  budgeted: string;
  isBad?: boolean;
}

/** For example "$188.25 of $160.00". */
export const BudgetAmounts = ({ amount, budgeted, isBad }: BudgetAmountsProps) => (
  <span className={styles.amounts}>
    <span className={`${styles.actual} ${isBad ? styles.bad : ''}`}>{amount}</span> of{' '}
    <span className={styles.budgeted}>{budgeted}</span>
  </span>
);
