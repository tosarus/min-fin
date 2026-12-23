import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, AccountType, Transaction, TransactionType } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { AccountRepository, CashFlowRepository, TransactionRepository } from '../repositories';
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
  ({
    id,
    workbook_id: WB,
    date: '2026-01-01',
    type,
    description: id,
    amount,
    account_from: from,
    account_to: to,
  }) as Transaction;

describe('balances after changing transactions', () => {
  let accounts: Account[];
  let transactions: Transaction[];
  const balance = (id: string) => accounts.find((acc) => acc.id === id)!.balance;
  const service = () => new TransactionsService(new QueryManager());

  beforeEach(() => {
    vi.restoreAllMocks();
    accounts = [
      account('checking', AccountType.Banking, '$70.00'),
      account('savings', AccountType.Banking, '$10.00'),
      account('food', AccountType.Expence),
    ];
    transactions = [transaction('lunch', TransactionType.Expence, 'checking', 'food', '$30.00')];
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
    vi.spyOn(TransactionRepository.prototype, 'getById').mockImplementation(
      async (_, id) => transactions.find((trans) => trans.id === id)!
    );
    vi.spyOn(TransactionRepository.prototype, 'create').mockImplementation(async (_, trans) => trans as Transaction);
    vi.spyOn(TransactionRepository.prototype, 'update').mockImplementation(async (_, trans) => trans as Transaction);
    vi.spyOn(TransactionRepository.prototype, 'remove').mockResolvedValue(undefined as never);
    vi.spyOn(CashFlowRepository.prototype, 'save').mockResolvedValue();
    vi.spyOn(CashFlowRepository.prototype, 'remove').mockResolvedValue(undefined as never);
    vi.spyOn(CashFlowRepository.prototype, 'findAfterDate').mockResolvedValue([]);
  });

  it('subtracts a new expense', async () => {
    await service().processSave(WB, { ...transactions[0], id: '', amount: '$5.50' });
    expect(balance('checking')).toBe('$64.50');
  });

  it('applies only the difference when the amount changes', async () => {
    await service().processSave(WB, { ...transactions[0], amount: '$50.00' });
    expect(balance('checking')).toBe('$50.00');
  });

  it('corrects both accounts when the transaction moves to another one', async () => {
    await service().processSave(WB, { ...transactions[0], account_from: 'savings' });
    expect(balance('checking')).toBe('$100.00');
    expect(balance('savings')).toBe('-$20.00');
  });

  it('gives the amount back when the transaction is removed', async () => {
    await service().processRemoval(WB, 'lunch');
    expect(balance('checking')).toBe('$100.00');
  });
});
