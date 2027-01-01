import React from 'react';
import { Button } from 'antd';
import { useSelector } from 'react-redux';
import { AmountSpan, useNow } from '../../common';
import { Selectors } from '../../store';
import { BankAccount, BankConnection } from '../../types';
import { Section } from '../Settings/Section';
import { formatShortDate } from '../utils';
import { ConnectionAlert } from './ConnectionAlert';
import styles from './Connections.module.css';
import { getBankAccountName } from './names';
import { describeSync, hasSyncedAccounts, isMissing } from './syncStatus';

interface ConnectionCardProps {
  connection: BankConnection;
  /** Only the owner of the workbook can change something. */
  editable: boolean;
  onChoose: () => void;
  onDisconnect: () => void;
  /** Loads the list of accounts from the bank again. */
  onLoad: () => void;
}

export const ConnectionCard = ({ connection, editable, onChoose, onDisconnect, onLoad }: ConnectionCardProps) => {
  const { accounts, institution_name } = connection;
  const now = useNow();
  const accountMap = useSelector(Selectors.currentAccountMap);

  const describe = ({ account_id, start_date }: BankAccount) =>
    account_id ? (
      <>
        {accountMap.get(account_id)?.name}
        <div className={styles.note}>from {formatShortDate(start_date ?? undefined)}</div>
      </>
    ) : (
      <span className={styles.note}>Not synced</span>
    );

  const disconnect = editable && (
    <Button
      aria-label={`Disconnect ${institution_name}`}
      className={styles.disconnect}
      danger
      onClick={onDisconnect}
      type="text">
      Disconnect
    </Button>
  );

  return (
    <Section action={disconnect} title={institution_name}>
      {hasSyncedAccounts(connection) && <p className={styles.note}>{describeSync(connection, now)}</p>}
      <ConnectionAlert className={styles.alert} connection={connection} onChoose={onChoose} />
      {accounts.length > 0 && (
        <div className={styles.accounts}>
          <div className={styles.columns}>
            <span>At the bank</span>
            <span>In Min Fin</span>
          </div>
          {accounts.map((account) => (
            <div key={account.id} className={styles.account}>
              <div>
                {getBankAccountName(account)}
                {isMissing(connection, account) && <div className={styles.note}>No longer at the bank</div>}
                {account.balance && (
                  <div className={styles.note}>
                    <AmountSpan amount={account.balance} />
                  </div>
                )}
              </div>
              <div>{describe(account)}</div>
            </div>
          ))}
        </div>
      )}
      {accounts.length === 0 && <p className={styles.note}>The list of accounts couldn&apos;t be loaded from the bank.</p>}
      {editable && (
        <div className={styles.buttons}>
          {accounts.length > 0 ? (
            <Button onClick={onChoose}>Change accounts</Button>
          ) : (
            <Button onClick={onLoad}>Load accounts</Button>
          )}
        </div>
      )}
    </Section>
  );
};
