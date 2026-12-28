import { describe, expect, it } from 'vitest';
import { Account, AccountType, Transaction, TransactionType } from '../types';
import { toExport } from './export';

const accounts = [
  { id: 'a', name: 'Visa', type: AccountType.Credit },
  { id: 'b', name: 'Food', type: AccountType.Expense },
] as Account[];

const transaction = (order: number, more: Partial<Transaction> = {}) =>
  ({
    order,
    type: TransactionType.Expense,
    account_from: 'a',
    account_to: 'b',
    date: '2026-12-05',
    description: `name ${order}`,
    amount: '-$1,050.20',
    detail: '',
    tag: '',
    pending: false,
    recurring: false,
    ...more,
  }) as Transaction;

const row = { type: TransactionType.Expense, date: '2026-12-05', amount: '-$1,050.20', from: 1, to: 2 };

describe('toExport', () => {
  it('numbers the accounts and leaves out what is empty', () => {
    expect(toExport(accounts, [transaction(1)])).toEqual({
      accounts: [
        { id: 1, name: 'Visa', type: AccountType.Credit },
        { id: 2, name: 'Food', type: AccountType.Expense },
      ],
      transactions: [{ ...row, description: 'name 1' }],
    });
  });

  it('keeps the details, the tags and the marks', () => {
    const more = { detail: 'two', tag: 'trip,family', pending: true, recurring: true };
    expect(toExport(accounts, [transaction(1, more)]).transactions[0]).toEqual({ ...row, description: 'name 1', ...more });
  });

  it('lists the transactions in the order they were added', () => {
    const { transactions } = toExport(accounts, [transaction(3), transaction(1), transaction(2)]);
    expect(transactions.map((trans) => trans.description)).toEqual(['name 1', 'name 2', 'name 3']);
  });
});
