import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toExport } from '@shared/calcs';
import { Account, AccountType, ImportTransaction, Transaction, TransactionType } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { AccountRepository, CashFlowRepository, TransactionRepository } from '../repositories';
import { StorageService } from './StorageService';
import { TransactionsService } from './TransactionsService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isAdmin: () => false, getPool }));

const WB = 'wb';
const account = (id: string, type: AccountType, balance = '$0.00'): Account => ({
  id,
  workbook_id: WB,
  name: id,
  type,
  balance,
});
const transaction = (id: string, type: TransactionType, from: string, to: string, amount: string) =>
  ({ id, workbook_id: WB, date: '2026-01-01', type, amount, account_from: from, account_to: to }) as Transaction;

describe('import of an exported file', () => {
  const accounts = [
    account('checking', AccountType.Banking),
    account('visa', AccountType.Credit),
    account('food', AccountType.Expense),
  ];
  const marks = { pending: true, recurring: true, tag: 'trip,family' };
  const importRows = (rows: ImportTransaction[]) =>
    new StorageService(new QueryManager()).processImport(WB, rows).transactions!;

  it('keeps the tags and the marks', () => {
    const exported = toExport(accounts, [
      { ...transaction('1', TransactionType.Expense, 'visa', 'food', '$30.00'), ...marks },
      { ...transaction('2', TransactionType.Transfer, 'checking', 'visa', '$30.00'), ...marks },
    ]);
    const imported = importRows(exported);
    expect(imported.map((trans) => trans.type)).toEqual([TransactionType.Expense, TransactionType.Transfer]);
    imported.forEach((trans) => expect(trans).toMatchObject(marks));
  });

  it('reads files without them', () => {
    const older = {
      date: '2026-01-01',
      descr: '',
      detail: '',
      amount: 30,
      type: 'debit',
      category: 'food',
      account: 'visa',
    };
    expect(importRows([older])[0]).toMatchObject({ pending: false, recurring: false, tag: '' });
  });
});

describe('balances and import', () => {
  let accounts: Account[];
  let transactions: Transaction[];
  const balances = () => Object.fromEntries(accounts.map((acc) => [acc.id, acc.balance]));

  beforeEach(() => {
    vi.restoreAllMocks();
    accounts = [];
    transactions = [];
    const query = async () => ({ rows: [] });
    getPool.mockReturnValue({ query, connect: async () => ({ query, release: vi.fn() }) });

    vi.spyOn(AccountRepository.prototype, 'getForWorkbook').mockImplementation(async () => structuredClone(accounts));
    vi.spyOn(AccountRepository.prototype, 'getByTypes').mockImplementation(async (_, types) =>
      structuredClone(accounts.filter((acc) => types.includes(acc.type)))
    );
    vi.spyOn(AccountRepository.prototype, 'create').mockImplementation(async (_, acc) => {
      const created = account(acc.name!, acc.type!);
      accounts.push(created);
      return { ...created };
    });
    vi.spyOn(AccountRepository.prototype, 'update').mockImplementation(async (_, update) => {
      const acc = accounts.find((a) => a.id === update.id)!;
      Object.assign(acc, update);
      return { ...acc };
    });
    vi.spyOn(TransactionRepository.prototype, 'getAll').mockImplementation(async () => transactions);
    vi.spyOn(TransactionRepository.prototype, 'create').mockImplementation(async (_, trans) => trans as Transaction);
    vi.spyOn(CashFlowRepository.prototype, 'save').mockResolvedValue();
    vi.spyOn(CashFlowRepository.prototype, 'findAfterDate').mockResolvedValue([]);
  });

  describe('generateCashFlows', () => {
    const generate = () => new TransactionsService(new QueryManager()).generateCashFlows(WB);

    beforeEach(() => {
      accounts = [
        account('checking', AccountType.Banking, '$70.00'),
        account('card', AccountType.Credit, '$0.00'),
        account('salary', AccountType.Income),
        account('food', AccountType.Expense),
      ];
      transactions = [
        transaction('1', TransactionType.Income, 'salary', 'checking', '$100.00'),
        transaction('2', TransactionType.Expense, 'checking', 'food', '$30.00'),
      ];
    });

    it('keeps correct balances unchanged however often it runs', async () => {
      await generate();
      await generate();
      expect(balances()).toMatchObject({ checking: '$70.00', card: '$0.00' });
    });

    it('repairs wrong balances, also for accounts without transactions', async () => {
      accounts[0].balance = '$140.00';
      accounts[1].balance = '$55.00';
      const update = await generate();
      expect(balances()).toMatchObject({ checking: '$70.00', card: '$0.00' });
      expect(update.accounts!.map((acc) => acc.id)).toEqual(['checking', 'card']);
    });
  });

  describe('import guard', () => {
    const rows: ImportTransaction[] = [
      { date: '2026-01-01', descr: 'Pay', detail: '', amount: 50, type: 'debit', category: 'Transfer', account: 'checking' },
      { date: '2026-01-02', descr: 'Pay', detail: '', amount: 50, type: 'credit', category: 'Transfer', account: 'card' },
    ];
    const runImport = () => new StorageService(new QueryManager()).importTransactions(WB, rows);

    it('imports into a workbook that only has the automatic opening account', async () => {
      accounts = [account('opening', AccountType.Opening)];
      const update = await runImport();
      expect(update.accounts!.map((acc) => acc.name)).toEqual(['checking', 'card']);
      expect(update.transactions).toHaveLength(1);
    });

    it('refuses a workbook that already has accounts', async () => {
      accounts = [account('opening', AccountType.Opening), account('checking', AccountType.Banking)];
      await expect(runImport()).rejects.toMatchObject({ httpCode: 400 });
      expect(AccountRepository.prototype.create).not.toHaveBeenCalled();
    });
  });
});
