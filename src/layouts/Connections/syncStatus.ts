import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { BANK_SYNC_MINUTES, BankAccount, BankConnection, BankError } from '../../types';
import { formatShortDate } from '../utils';
import { getBankAccountName } from './names';

dayjs.extend(relativeTime);

/** Whether an account in Min Fin was chosen for one of its accounts. */
export const hasSyncedAccounts = ({ accounts }: BankConnection) => accounts.some((account) => account.account_id);

/** The clock here can be a little behind the one of the server. */
export const isSyncDue = ({ synced_at }: BankConnection, now: number) =>
  !synced_at || Math.abs(now - Date.parse(synced_at)) >= BANK_SYNC_MINUTES * 60 * 1000;

const formatAgo = (time: string, now: number) => dayjs(Math.min(Date.parse(time), now)).from(now);

/** When it was synced, and how old the data is. Plaid asks the bank only a few times a day. */
export const describeSync = ({ error, synced_at, updated_at }: BankConnection, now: number) => {
  if (!synced_at) {
    return 'Not synced yet';
  }
  // the other accounts are synced when one is missing
  const isFailed = error && error !== BankError.AccountMissing;
  const synced = `${isFailed ? 'Tried to sync' : 'Synced'} ${formatAgo(synced_at, now)}`;
  return updated_at ? `${synced} · bank data from ${formatAgo(updated_at, now)}` : synced;
};

interface ErrorInfo {
  text: string;
  /** What the owner can do about it. */
  action?: 'signIn' | 'changeAccounts';
}

/**
 * Whether the bank doesn't show a synced account any more. A sync empties what the bank told about it. Another one can
 * be empty too, but hardly at the same time.
 */
export const isMissing = ({ error }: BankConnection, { account_id, balance }: BankAccount) =>
  error === BankError.AccountMissing && account_id !== null && balance === null;

export const describeError = (connection: BankConnection): ErrorInfo | undefined => {
  const { accounts, error } = connection;
  switch (error) {
    case null:
      return undefined;
    case BankError.SignIn:
      return { text: 'The bank asks for a new sign-in. Until then, nothing new comes in.', action: 'signIn' };
    case BankError.NotReady:
      return { text: 'Plaid is still collecting the transactions. Please sync again in a few minutes.' };
    case BankError.NoAccess:
      return { text: "This server has no access to the bank, so it can't sync." };
    case BankError.Unreachable:
      return { text: "Plaid couldn't be reached. Please sync again later." };
    case BankError.AccountMissing: {
      const names = accounts.filter((account) => isMissing(connection, account)).map(getBankAccountName);
      return {
        text: `The bank doesn't show ${names.join(' and ') || 'one of the synced accounts'} any more. It may have been closed or renamed.`,
        action: 'changeAccounts',
      };
    }
    default:
      return { text: `Plaid reports ${error}.`, action: 'signIn' };
  }
};

/** What an empty list of bank transactions means. Only a sync that worked can tell that there's nothing. */
export const describeEmpty = (connection: BankConnection, account: BankAccount) => {
  const { error, synced_at } = connection;
  const since = formatShortDate(account.start_date ?? undefined);
  if (!synced_at) {
    return `Sync to see what was posted since ${since}`;
  }
  if (!account.is_read && error === BankError.NotReady) {
    return 'The bank is still being read';
  }
  const isUpToDate = !error || (error === BankError.AccountMissing && !isMissing(connection, account));
  return account.is_read && isUpToDate ? `Nothing posted since ${since}` : 'Nothing from the bank yet';
};
