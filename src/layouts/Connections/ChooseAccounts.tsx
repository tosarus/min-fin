import React, { useState } from 'react';
import { Button } from 'antd';
import { useSelector } from 'react-redux';
import { AccountSelect, DateField, EditorDialog, Field } from '../../common';
import { Selectors } from '../../store';
import { BankAccount, BankAccountChoice, BankConnection } from '../../types';
import { Links } from '../listViews';
import { formatDate, getAssetAccountIds } from '../utils';
import styles from './Connections.module.css';
import { getBankAccountName } from './names';
import { getEarliestStart, proposeStart } from './startDate';
import { isMissing } from './syncStatus';

type Choice = BankAccountChoice & { reason?: string };

interface ChooseAccountsProps {
  connection: BankConnection;
  /** The other connections of the workbook. Their accounts can't be chosen. */
  others: BankConnection[];
  onClose: () => void;
  onSubmit: (choices: BankAccountChoice[]) => void;
}

/** Sets which account in Min Fin belongs to each account at the bank, and from when on it's synced. */
export const ChooseAccounts = ({ connection, others, onClose, onSubmit }: ChooseAccountsProps) => {
  const accounts = useSelector(Selectors.currentAccounts) ?? [];
  const transactions = useSelector(Selectors.currentTransactions) ?? [];
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const today = formatDate();
  const earliest = getEarliestStart(today);

  const getChoice = (account: BankAccount): Choice => choices[account.id] ?? account;
  const change = ({ id }: BankAccount, choice: Omit<Choice, 'id'>) =>
    setChoices((old) => ({ ...old, [id]: { id, ...choice } }));

  const used = [...others.flatMap((other) => other.accounts), ...connection.accounts.map(getChoice)]
    .map((choice) => choice.account_id)
    .filter((id) => id !== null);
  const assets: string[] = getAssetAccountIds(accounts);

  const handleAccount = (account: BankAccount, account_id: string) => {
    if (!account_id) {
      change(account, { account_id: null, start_date: null });
    } else if (account_id === account.account_id) {
      change(account, account);
    } else {
      const { date, reason } = proposeStart(account_id, transactions, today);
      change(account, { account_id, start_date: date, reason });
    }
  };

  // the saved date may be older by now
  const isTooEarly = (account: BankAccount) => {
    const { start_date } = getChoice(account);
    return !!start_date && start_date < earliest && start_date !== account.start_date;
  };
  const isReady = (account: BankAccount) => {
    const { account_id, start_date } = getChoice(account);
    return !account_id || (!!start_date && !isTooEarly(account));
  };

  const renderStart = (account: BankAccount) => {
    const { account_id, reason, start_date } = getChoice(account);
    if (!account_id) {
      return <div />;
    }
    const id = `start-${account.id}`;
    return (
      <Field id={id} label="Start from">
        <DateField id={id} onChange={(date) => change(account, { account_id, start_date: date })} value={start_date ?? ''} />
        {isTooEarly(account) ? (
          <span className={styles.error}>The bank goes back to {earliest}</span>
        ) : (
          reason && <span className={styles.note}>{reason}</span>
        )}
      </Field>
    );
  };

  return (
    <EditorDialog
      canSubmit={connection.accounts.every(isReady)}
      onClose={onClose}
      onSubmit={() =>
        onSubmit(
          connection.accounts.map(getChoice).map(({ id, account_id, start_date }) => ({ id, account_id, start_date }))
        )
      }
      title={`Accounts at ${connection.institution_name}`}>
      <div className={`${styles.note} ${styles.wide}`}>
        What the bank posted before the start is ignored. An earlier start is safe: what you typed already is only linked,
        and never added twice.
      </div>
      {connection.accounts.map((account) => {
        const { account_id } = getChoice(account);
        const id = `account-${account.id}`;
        return (
          <React.Fragment key={account.id}>
            <Field id={id} label={getBankAccountName(account)}>
              <AccountSelect
                emptyText="Don't sync"
                id={id}
                onChange={(value) => handleAccount(account, value)}
                options={assets.filter((asset) => asset === account_id || !used.includes(asset))}
                value={account_id ?? ''}
              />
              {isMissing(connection, account) && (
                <span className={styles.note}>
                  No longer at the bank. If it&apos;s here under a new name or twice, choose &quot;Don&apos;t sync&quot; for
                  this one first.
                </span>
              )}
            </Field>
            {renderStart(account)}
          </React.Fragment>
        );
      })}
      <div className={`${styles.note} ${styles.wide}`}>
        Is an account missing?
        <Button href={Links.connectionSignIn(connection.id)} size="small" type="link">
          Share it at the bank
        </Button>
      </div>
    </EditorDialog>
  );
};
