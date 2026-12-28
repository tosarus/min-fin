import { Account, ExportedWorkbook, Transaction } from '../types';
import { sanitizeDate } from './utils';

/** In bytes. The server refuses larger requests, and an import is one request. */
export const MAX_IMPORT_SIZE = 5 * 1024 * 1024;

/** Lists the accounts and transactions of a workbook in the format that can be imported again. Budgets aren't included. */
export function toExport(accounts: Account[], transactions: Transaction[]): ExportedWorkbook {
  // short numbers instead of the ids of the database keep the file small
  const ids = new Map(accounts.map((acc, index) => [acc.id, index + 1]));

  return {
    accounts: accounts.map(({ id, name, type }) => ({ id: ids.get(id)!, name, type })),
    transactions: [...transactions]
      // import adds them in this order, which is also the order within a day
      .sort((a, b) => a.order - b.order)
      .map(({ date, type, description, amount, account_from, account_to, detail, tag, pending, recurring }) => ({
        date: sanitizeDate(date),
        type,
        description,
        amount,
        from: ids.get(account_from)!,
        to: ids.get(account_to)!,
        ...(detail && { detail }),
        ...(tag && { tag }),
        ...(pending && { pending }),
        ...(recurring && { recurring }),
      })),
  };
}
