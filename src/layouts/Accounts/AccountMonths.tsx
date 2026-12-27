import React from 'react';
import { DoubleLeftOutlined, DoubleRightOutlined } from '@ant-design/icons';
import { FlexLink, useIsPhone } from '../../common';
import { Links } from '../listViews';
import { formatMonth, formatShortMonth, getNextMonth, getPreviousMonth } from '../utils';
import styles from './Accounts.module.css';

interface AccountMonthsProps {
  accountId: string;
  month: string;
}

/** Links to the previous and next month. On a phone the current month is between them. */
export const AccountMonths = ({ accountId, month }: AccountMonthsProps) => {
  const isPhone = useIsPhone();
  const prevMonth = getPreviousMonth(month);
  const nextMonth = getNextMonth(month);

  return (
    <div className={styles.months}>
      <FlexLink
        aria-label={formatMonth(prevMonth)}
        className={styles.month}
        href={Links.accountsViewMonth(accountId, prevMonth)}
        replace={isPhone}>
        <DoubleLeftOutlined />
        {!isPhone && formatShortMonth(prevMonth)}
      </FlexLink>
      {isPhone && formatMonth(month)}
      {nextMonth ? (
        <FlexLink
          aria-label={formatMonth(nextMonth)}
          className={styles.month}
          href={Links.accountsViewMonth(accountId, nextMonth)}
          replace={isPhone}>
          {!isPhone && formatShortMonth(nextMonth)}
          <DoubleRightOutlined />
        </FlexLink>
      ) : (
        <span className={`${styles.month} ${styles.noMonth}`}>
          <DoubleRightOutlined />
        </span>
      )}
    </div>
  );
};
