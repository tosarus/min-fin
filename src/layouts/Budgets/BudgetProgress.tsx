import React from 'react';
import styles from './BudgetProgress.module.css';
import { BudgetProgressInfo } from './progress';

interface BudgetProgressProps extends BudgetProgressInfo {
  /** Part of the month that has passed, marked on the bar. */
  fraction: number;
}

export const BudgetProgress = ({ completed, fraction, status }: BudgetProgressProps) => (
  <div className={styles.bar}>
    <div className={`${styles.filled} ${styles[status]}`} style={{ width: `${completed}%` }} />
    {fraction > 0 && <div className={styles.today} style={{ left: `${fraction * 100}%` }} />}
  </div>
);
