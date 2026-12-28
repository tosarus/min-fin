import { describe, expect, it } from 'vitest';
import { Account, AccountType, Transaction, TransactionType } from '../types';
import { toExport } from './export';

const account = (id: string, type: AccountType) => ({ id, name: id.toUpperCase(), type }) as Account;
const accounts = [
  account('bank', AccountType.Banking),
  account('visa', AccountType.Credit),
  account('food', AccountType.Expense),
  account('work', AccountType.Income),
  account('start', AccountType.Opening),
];

const transaction = (type: TransactionType, account_from: string, account_to: string, more: Partial<Transaction> = {}) =>
  ({
    type,
    account_from,
    account_to,
    date: '2026-12-05',
    description: 'name',
    amount: '$1,050.20',
    pending: false,
    recurring: false,
    ...more,
  }) as Transaction;

const row = {
  date: '2026-12-05',
  descr: 'name',
  detail: '',
  amount: 1050.2,
  pending: false,
  recurring: false,
  tag: '',
};

describe('toExport', () => {
  it('names the account and the category', () => {
    expect(toExport(accounts, [transaction(TransactionType.Expense, 'visa', 'food')])).toEqual([
      { ...row, type: 'debit', category: 'FOOD', account: 'VISA' },
    ]);
    expect(toExport(accounts, [transaction(TransactionType.Income, 'work', 'bank')])).toEqual([
      { ...row, type: 'credit', category: 'WORK', account: 'BANK' },
    ]);
  });

  it('writes both halves of a transfer', () => {
    expect(toExport(accounts, [transaction(TransactionType.Transfer, 'bank', 'visa')])).toEqual([
      { ...row, type: 'debit', category: 'Transfer', account: 'BANK' },
      { ...row, type: 'credit', category: 'Transfer', account: 'VISA' },
    ]);
  });

  it('writes the direction of an opening balance as the type', () => {
    const opening = (amount: string) => transaction(TransactionType.Opening, 'start', 'visa', { amount });
    expect(toExport(accounts, [opening('$5.00'), opening('-$5.00')])).toEqual([
      { ...row, amount: 5, type: 'credit', category: 'Transfer', account: 'VISA' },
      { ...row, amount: 5, type: 'debit', category: 'Transfer', account: 'VISA' },
    ]);
  });

  it('keeps the details, the tags and the marks', () => {
    const more = { detail: 'two', tag: 'trip,family', pending: true, recurring: true };
    const [expense] = toExport(accounts, [transaction(TransactionType.Expense, 'visa', 'food', more)]);
    expect(expense).toMatchObject(more);
  });
});
