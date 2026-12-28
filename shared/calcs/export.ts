import currency from 'currency.js';
import { Account, ImportTransaction, Transaction, TransactionType } from '../types';
import { sanitizeDate } from './utils';

/** Lists transactions in the format that can be imported again. A transfer takes two rows, one for each account. */
export function toExport(accounts: Account[], transactions: Transaction[]): ImportTransaction[] {
  const names = new Map(accounts.map((acc) => [acc.id, acc.name]));
  const getName = (id: string) => names.get(id) || '';

  return transactions.flatMap((trans): ImportTransaction[] => {
    const { date, description, detail, account_from, account_to, pending, recurring, tag } = trans;
    const amount = currency(trans.amount).value;
    const row = (type: 'credit' | 'debit', category: string, account: string): ImportTransaction => ({
      date: sanitizeDate(date),
      descr: description,
      detail: detail || '',
      amount,
      type,
      category,
      account: getName(account),
      pending,
      recurring,
      tag: tag || '',
    });

    switch (trans.type) {
      case TransactionType.Expense:
        return [row('debit', getName(account_to), account_from)];
      case TransactionType.Income:
        return [row('credit', getName(account_from), account_to)];
      case TransactionType.Transfer:
        return [row('debit', 'Transfer', account_from), row('credit', 'Transfer', account_to)];
      case TransactionType.Opening:
        return [{ ...row(amount < 0 ? 'debit' : 'credit', 'Transfer', account_to), amount: Math.abs(amount) }];
      default:
        return [];
    }
  });
}
