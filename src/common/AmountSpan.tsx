import React from 'react';
import styles from './AmountSpan.module.css';

interface AmountSpanProps {
  amount: string;
  noColor?: boolean;
}

export const AmountSpan = ({ amount, noColor }: AmountSpanProps) => {
  const color = noColor ? '' : amount.includes('-') ? styles.spending : styles.income;
  return <span className={`${styles.amount} ${color}`}>{amount}</span>;
};
