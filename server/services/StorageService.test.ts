import { beforeEach, describe, expect, it, vi } from 'vitest';
import { strToCents, toExport } from '@shared/calcs';
import { Account, AccountType, Transaction, TransactionType } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { AccountRepository, CashFlowRepository, TransactionRepository, WorkbookRepository } from '../repositories';
import { StorageService } from './StorageService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: () => false, getPool }));

const WB = 'wb';
const { Banking, Credit, Expense, Income, Opening, Removed } = AccountType;
const OPENING = { id: 'start', name: 'Starting Balances (hidden)', type: Opening } as Account;

const account = (name: string, type: AccountType) => ({ id: name, name, type }) as Account;
const transaction = (type: TransactionType, account_from: string, account_to: string, amount: string, more = {}) =>
  ({ date: '2026-01-01', order: 1, description: type, type, account_from, account_to, amount, ...more }) as Transaction;

describe('import of an exported workbook', () => {
  let accounts: Account[];
  let transactions: Transaction[];
  let committed: boolean;
  const savedFlows = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    savedFlows.mockReset();
    accounts = [{ ...OPENING, id: 'new start' }];
    transactions = [];
    committed = false;
    const query = async (text: unknown) => {
      committed ||= text === 'COMMIT';
      return { rows: [] };
    };
    getPool.mockReturnValue({ query, connect: async () => ({ query, release: vi.fn() }) });

    vi.spyOn(WorkbookRepository.prototype, 'lock').mockResolvedValue(undefined as never);
    vi.spyOn(AccountRepository.prototype, 'getForWorkbook').mockImplementation(async () => structuredClone(accounts));
    vi.spyOn(AccountRepository.prototype, 'getByTypes').mockImplementation(async (_, types) =>
      structuredClone(accounts.filter((acc) => types.includes(acc.type)))
    );
    vi.spyOn(AccountRepository.prototype, 'create').mockImplementation(async (_, acc) => {
      const added = { ...acc, id: `new ${accounts.length}`, balance: '$0.00' } as Account;
      accounts.push(added);
      return { ...added };
    });
    vi.spyOn(AccountRepository.prototype, 'update').mockImplementation(async (_, update) =>
      Object.assign(accounts.find((acc) => acc.id === update.id)!, update)
    );
    vi.spyOn(TransactionRepository.prototype, 'getAll').mockImplementation(async () => transactions);
    vi.spyOn(TransactionRepository.prototype, 'create').mockImplementation(async (_, trans) => {
      const added = { ...trans, id: `t${transactions.length}`, order: transactions.length } as Transaction;
      transactions.push(added);
      return added;
    });
    vi.spyOn(CashFlowRepository.prototype, 'getAccountIds').mockResolvedValue([]);
    vi.spyOn(CashFlowRepository.prototype, 'save').mockImplementation(async (flow) => savedFlows(flow));
    vi.spyOn(CashFlowRepository.prototype, 'findAfterDate').mockResolvedValue([]);
  });

  const importWorkbook = (file: any) => new StorageService(new QueryManager()).importWorkbook(WB, file);

  it('gives the same accounts, transactions and balances', async () => {
    const more = { detail: 'monthly', tag: 'trip,family', pending: true, recurring: true };
    const file = toExport(
      [
        OPENING,
        account('checking', Banking),
        account('savings', Banking),
        account('never paid', Credit),
        account('food', Expense),
        account('work', Income),
        account('unused', Expense),
      ],
      [
        transaction(TransactionType.Opening, 'start', 'checking', '$500.00'),
        transaction(TransactionType.Opening, 'start', 'savings', '-$500.00'),
        transaction(TransactionType.Income, 'work', 'checking', '$1,000.00'),
        transaction(TransactionType.Expense, 'never paid', 'food', '$40.00'),
        transaction(TransactionType.Expense, 'never paid', 'food', '-$15.00'),
        transaction(TransactionType.Transfer, 'checking', 'savings', '$200.00', more),
      ]
    );
    const update = await importWorkbook(file);

    expect(committed).toBe(true);
    // the workbook keeps its own opening account
    expect(accounts.filter((acc) => acc.type === Opening)).toHaveLength(1);
    expect(toExport(accounts, transactions)).toEqual(file);
    expect(update.accounts).toHaveLength(accounts.length);
    expect(update.transactions).toHaveLength(6);
    const balances = Object.fromEntries(accounts.map((acc) => [acc.name, strToCents(acc.balance ?? '0')]));
    expect(balances).toMatchObject({ checking: 130000, savings: -30000, 'never paid': -2500 });
  });

  it('keeps removed accounts, with the cash flows that budgets need', async () => {
    const file = toExport(
      [account('old card', Removed), account('old category', Removed), account('checking', Banking)],
      [
        transaction(TransactionType.Expense, 'old card', 'old category', '$40.00'),
        transaction(TransactionType.Expense, 'checking', 'old category', '$5.00'),
      ]
    );
    await importWorkbook(file);
    expect(toExport(accounts.slice(1), transactions)).toEqual(file);
    const names = savedFlows.mock.calls.map(([flow]) => accounts.find((acc) => acc.id === flow.account_id)!.name);
    expect(names).toEqual(['old card', 'checking']);
  });

  it('refuses a workbook that already has accounts', async () => {
    accounts.push(account('checking', Banking));
    await expect(importWorkbook({ accounts: [], transactions: [] })).rejects.toMatchObject({ httpCode: 400 });
  });

  const accountRow = { id: 1, name: 'checking', type: Banking };
  const row = { date: '2026-01-01', type: TransactionType.Transfer, description: '', amount: '$5.00', from: 1, to: 1 };

  it.each([
    ['nothing', undefined],
    ['the format of older versions', [{ date: '2026-01-01', descr: 'a', category: 'Transfer' }]],
    ['an unknown account type', { accounts: [{ ...accountRow, type: 'x' }], transactions: [] }],
    ['the same account twice', { accounts: [accountRow, accountRow], transactions: [] }],
    ['an empty transaction', { accounts: [accountRow], transactions: [null] }],
    ['an unknown account', { accounts: [accountRow], transactions: [{ ...row, to: 2 }] }],
    ['a wrong date', { accounts: [accountRow], transactions: [{ ...row, date: '2026-02-31' }] }],
    ['a wrong amount', { accounts: [accountRow], transactions: [{ ...row, amount: 'five' }] }],
  ])('refuses %s', async (_, file) => {
    await expect(importWorkbook(file)).rejects.toMatchObject({ httpCode: 400 });
    expect(accounts).toHaveLength(1);
  });
});
