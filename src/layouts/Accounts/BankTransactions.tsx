import React, { useEffect } from 'react';
import { Button } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { DownOutlined, UpOutlined } from '@ant-design/icons';
import { AmountSpan, EntryDescription, useAppInfo, useNow } from '../../common';
import { Actions, Selectors } from '../../store';
import { Account, BankTransaction } from '../../types';
import { ConnectionAlert } from '../Connections/ConnectionAlert';
import { SyncButton } from '../Connections/SyncButton';
import { describeEmpty, describeSync } from '../Connections/syncStatus';
import { useBankAccount } from '../Connections/useBankAccount';
import page from '../Page.module.css';
import { formatShortDate } from '../utils';
import styles from './Bank.module.css';
import { useBankListOpen } from './useBankListOpen';

const describe = ({ merchant, posted_date, purchase_date }: BankTransaction) =>
  [merchant, purchase_date && purchase_date !== posted_date && `bought ${formatShortDate(purchase_date)}`]
    .filter(Boolean)
    .join(' · ');

/** The transactions that the bank shows for a synced account. They aren't a part of the balance. */
export const BankTransactions = ({ account }: { account: Account }) => {
  const dispatch = useDispatch();
  const workbookId = useSelector(Selectors.activeWorkbook)?.id;
  const isLoaded = !!useSelector(Selectors.currentConnections);
  const transactions = useSelector(Selectors.currentBankTransactions)?.filter((tr) => tr.account_id === account.id) ?? [];
  const found = useBankAccount(account.id);
  const { bankSync } = useAppInfo();
  const now = useNow();
  const [isOpen, toggleOpen] = useBankListOpen();

  useEffect(() => {
    if (bankSync && workbookId && !isLoaded) {
      dispatch(Actions.loadConnections(workbookId));
    }
  }, [bankSync, dispatch, isLoaded, workbookId]);

  if (!found) {
    return null;
  }
  const { bankAccount, connection } = found;

  return (
    <section className={`${page.card} ${styles.list}`}>
      <div className={styles.header}>
        <h2>
          <Button
            aria-expanded={isOpen}
            icon={isOpen ? <UpOutlined /> : <DownOutlined />}
            iconPlacement="end"
            onClick={toggleOpen}
            type="text">
            From the bank · {transactions.length}
          </Button>
        </h2>
        <span className={styles.status}>{describeSync(connection, now)}</span>
        <SyncButton connections={[connection]}>Sync</SyncButton>
      </div>
      <ConnectionAlert className={styles.alert} connection={connection} />
      {isOpen && (
        <div className={styles.rows}>
          {transactions.map((tr) => (
            <div key={tr.id} className={styles.row}>
              <span className={styles.date}>{formatShortDate(tr.posted_date)}</span>
              <div>
                <EntryDescription detail={describe(tr)} name={tr.description} pending={false} />
              </div>
              <AmountSpan amount={tr.amount} />
            </div>
          ))}
          {transactions.length === 0 && <div className={styles.empty}>{describeEmpty(connection, bankAccount)}</div>}
        </div>
      )}
    </section>
  );
};
