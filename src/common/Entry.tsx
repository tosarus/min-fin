import React from 'react';
import { AmountSpan } from './AmountSpan';
import styles from './Entry.module.css';

interface EntryNameProps {
  name: string;
  pending: boolean;
  tags?: string[];
}

const EntryName = ({ name, pending, tags = [] }: EntryNameProps) => (
  <div className={styles.name}>
    {name}
    {tags.map((tag) => (
      <React.Fragment key={tag}>
        {' '}
        <span className={styles.tag}>{tag}</span>
      </React.Fragment>
    ))}
    {pending && (
      <>
        {' '}
        <span className={styles.pending}>Pending</span>
      </>
    )}
  </div>
);

/** The description of a transaction in a table, with the details below it. */
export const EntryDescription = ({ detail, ...name }: EntryNameProps & { detail?: string }) => (
  <>
    <EntryName {...name} />
    {detail && <div className={styles.secondary}>{detail}</div>}
  </>
);

/** A transaction in a list on a phone. */
export const EntryCard = (props: EntryNameProps & { amount: string; balance?: string; info: string }) => {
  const { amount, balance, info, ...name } = props;
  return (
    <div className={styles.card}>
      <div className={styles.left}>
        <EntryName {...name} />
        <div className={styles.secondary}>{info}</div>
      </div>
      <div className={styles.right}>
        <AmountSpan amount={amount} />
        {balance && <div className={styles.secondary}>{balance}</div>}
      </div>
    </div>
  );
};
