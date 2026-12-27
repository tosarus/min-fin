import { describe, expect, it } from 'vitest';
import { Account, AccountType, BudgetAccount, Transaction, TransactionType } from '../../types';
import { getRemovedAccounts, isAccountUsed } from './accountUtils';

const account = (id: string, type = AccountType.Removed) => ({ id, name: id, type }) as Account;
const transaction = (type: TransactionType, account_from: string, account_to: string) =>
  ({ type, account_from, account_to }) as Transaction;

const transactions = [
  transaction(TransactionType.Income, 'salary', 'bank'),
  transaction(TransactionType.Expence, 'bank', 'food'),
  transaction(TransactionType.Expence, 'card', 'food'),
  transaction(TransactionType.Transfer, 'bank', 'card'),
];
const budgets = [{ account_id: 'planned' }] as BudgetAccount[];

describe('getRemovedAccounts', () => {
  const list = (...accounts: Account[]) =>
    getRemovedAccounts(accounts, transactions, budgets).map((item) => [item.account.id, item.type, item.transactionCount]);

  it('works out the type of categories from the transactions, sorted by name', () => {
    expect(list(account('salary'), account('food'), account('card'), account('bank'))).toEqual([
      ['bank', undefined, 3],
      ['card', undefined, 2],
      ['food', AccountType.Expence, 2],
      ['salary', AccountType.Income, 1],
    ]);
  });

  it('takes one that only has budgets for a spending category', () => {
    expect(list(account('planned'))).toEqual([['planned', AccountType.Expence, 0]]);
  });

  it('leaves out accounts that are not removed, and unused ones, which the server deleted', () => {
    expect(list(account('bank', AccountType.Banking), account('unused'))).toEqual([]);
  });
});

it('isAccountUsed looks at transactions and budgets', () => {
  expect(['salary', 'card', 'planned', 'unused'].map((id) => isAccountUsed(id, transactions, budgets))).toEqual([
    true,
    true,
    true,
    false,
  ]);
});
