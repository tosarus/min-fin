import React from 'react';
import { AmountSpan } from '../../common';
import { Account } from '../../types';
import { useBankAccount } from '../Connections/useBankAccount';
import { formatShortDate } from '../utils';
import styles from './Bank.module.css';

/** What the bank tells about a synced account. What it doesn't tell is left out. */
export const BankFigures = ({ account }: { account: Account }) => {
  const bankAccount = useBankAccount(account.id)?.bankAccount;
  if (!bankAccount) {
    return null;
  }
  const { balance, credit_limit, minimum_payment, payment_due_date, pending, statement_balance, statement_date } =
    bankAccount;

  return (
    <div className={styles.figures}>
      {(balance || pending || credit_limit) && (
        <div>
          <b>At the bank</b>
          {balance && (
            <span>
              Balance <AmountSpan amount={balance} />
            </span>
          )}
          {pending && (
            <span>
              Pending <AmountSpan amount={pending} />
            </span>
          )}
          {credit_limit && (
            <span>
              Limit <AmountSpan amount={credit_limit} noColor />
            </span>
          )}
        </div>
      )}
      {statement_balance && (
        <div>
          <b>Statement</b>
          <span>
            {statement_date && `${formatShortDate(statement_date)}, `}
            <AmountSpan amount={statement_balance} />
          </span>
          {minimum_payment && payment_due_date && (
            <span>
              Minimum <AmountSpan amount={minimum_payment} noColor />, due {formatShortDate(payment_due_date)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
