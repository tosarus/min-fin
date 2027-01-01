import { NewBankTransaction } from './convert';

export type SavedBankTransaction = NewBankTransaction & {
  id: string;
  /** Empty if it came from an earlier connection. */
  bank_account_id: string | null;
  /** Linked to a typed transaction, or skipped. */
  decided: boolean;
  /** The bank doesn't show it any more. It's only kept because it's decided. */
  removed: boolean;
};

export type BankChanges = {
  /** Added and changed ones. */
  transactions: NewBankTransaction[];
  /** Plaid's ids. */
  removed: string[];
  /** Everything that the bank has, and not only what changed since the last time. */
  isFull: boolean;
};

export type MergedTransactions = {
  added: NewBankTransaction[];
  /** With our id of the saved one. */
  changed: (NewBankTransaction & { id: string })[];
  /** Our ids of those that the bank doesn't show any more, but that are decided. */
  removed: string[];
  /** Our ids of those to delete. */
  deleted: string[];
};

const FIELDS = [
  'plaid_transaction_id',
  'posted_date',
  'purchase_date',
  'amount_cent',
  'description',
  'merchant',
  'pending',
] as const;

const getKey = ({ posted_date, amount_cent, description }: NewBankTransaction) =>
  [posted_date, amount_cent, description].join('|');

/**
 * Compares what the bank sent with what is saved for the same account in Min Fin. A new transaction is the same as a
 * saved one, if that one is gone or from an earlier connection, and both have the same posting date, amount and text.
 * They are paired one to one, so that two equal purchases stay two.
 */
export const mergeTransactions = (
  saved: SavedBankTransaction[],
  { transactions, removed, isFull }: BankChanges,
  startDate: string,
  bankAccountId: string
): MergedTransactions => {
  const gone = new Set(removed);
  // one that changed while it was read comes twice, and the last one counts
  const received = new Map(transactions.map((trans) => [trans.plaid_transaction_id, trans]));
  gone.forEach((id) => received.delete(id));
  const firstDate = [...received.values()].map((trans) => trans.posted_date).sort()[0];

  const result: MergedTransactions = { added: [], changed: [], removed: [], deleted: [] };
  const change = (old: SavedBankTransaction, trans: NewBankTransaction) => {
    received.delete(trans.plaid_transaction_id);
    // the bank can correct the date
    if (!old.decided && !trans.pending && trans.posted_date < startDate) {
      result.deleted.push(old.id);
    } else if (old.removed || old.bank_account_id !== bankAccountId || FIELDS.some((field) => old[field] !== trans[field])) {
      result.changed.push({ ...trans, id: old.id });
    }
  };

  const unmatched: SavedBankTransaction[] = [];
  saved.forEach((old) => {
    const trans = received.get(old.plaid_transaction_id);
    if (trans) {
      change(old, trans);
    } else {
      unmatched.push(old);
    }
  });

  // of equal ones, a decision is kept first
  unmatched.sort((a, b) => Number(b.decided) - Number(a.decided));
  unmatched.forEach((old) => {
    // only the days that the bank sent can tell that something is missing
    const isMissing = isFull && (old.pending || (!!firstDate && old.posted_date >= firstDate));
    const isGone = isMissing || gone.has(old.plaid_transaction_id);
    if (!isGone && !old.removed && old.bank_account_id !== null) {
      return;
    }
    // pending ones are replaced when they post, and nothing is decided about them
    const same = !old.pending && [...received.values()].find((trans) => !trans.pending && getKey(trans) === getKey(old));
    if (same) {
      change(old, same);
    } else if (isGone && !old.decided) {
      result.deleted.push(old.id);
    } else if (isGone && !old.removed) {
      result.removed.push(old.id);
    }
  });

  // pending ones are only counted, and one from before the start can still post after it
  result.added = [...received.values()].filter((trans) => trans.pending || trans.posted_date >= startDate);
  return result;
};
