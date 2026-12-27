import React from 'react';
import { AmountSpan } from './AmountSpan';
import styles from './Figures.module.css';

export interface Figure {
  amount: string;
  label: string;
}

/** Amounts next to each other, each below its label. The first one is the largest. */
export const Figures = ({ equal, items }: { equal?: boolean; items: Figure[] }) => (
  <div className={`${styles.figures} ${equal ? '' : styles.first}`}>
    {items.map(({ amount, label }) => (
      <div key={label}>
        <div className={styles.label}>{label}</div>
        <div className={styles.amount}>
          <AmountSpan amount={amount} />
        </div>
      </div>
    ))}
  </div>
);
