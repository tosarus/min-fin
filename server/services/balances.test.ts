import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, AccountType, Transaction, TransactionType } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { AccountRepository, CashFlowRepository, TransactionRepository } from '../repositories';
import { TransactionsService } from './TransactionsService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: () => false, getPool }));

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

describe('balances', () => {
  let accounts: Account[];
  let transactions: Transaction[];
  const balances = () => Object.fromEntries(accounts.map((acc) => [acc.id, acc.balance]));

  beforeEach(() => {
    vi.restoreAllMocks();
    accounts = [];
    transactions = [];
    const query = async () => ({ rows: [] });
    getPool.mockReturnValue({ query, connect: async () => ({ query, release: vi.fn() }) });

    vi.spyOn(AccountRepository.prototype, 'getByTypes').mockImplementation(async (_, types) =>
      structuredClone(accounts.filter((acc) => types.includes(acc.type)))
    );
    vi.spyOn(AccountRepository.prototype, 'update').mockImplementation(async (_, update) => {
      const acc = accounts.find((a) => a.id === update.id)!;
      Object.assign(acc, update);
      return { ...acc };
    });
    vi.spyOn(TransactionRepository.prototype, 'getAll').mockImplementation(async () => transactions);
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
});
