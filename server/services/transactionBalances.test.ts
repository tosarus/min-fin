import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCashFlows } from '@shared/calcs';
import { Account, AccountType, CashFlow, Transaction, TransactionType } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { AppError } from '../errors';
import { AccountRepository, CashFlowRepository, TransactionRepository } from '../repositories';
import { AccountsService } from './AccountsService';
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

// Pool where `for update` waits until the transaction holding the lock ends, as in Postgres
const createLockingPool = () => {
  let unlocked = Promise.resolve();
  const connect = async () => {
    let unlock = () => {};
    const query = async (config: string | { text: string }) => {
      const text = typeof config === 'string' ? config : config.text;
      if (text.includes('for update')) {
        const previous = unlocked;
        unlocked = new Promise((resolve) => (unlock = resolve));
        await previous;
      } else if (text === 'COMMIT' || text === 'ROLLBACK') {
        unlock();
      }
      return { rows: [] };
    };
    return { query, release: vi.fn() };
  };
  return { connect };
};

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
      account('food', AccountType.Expense),
    ];
    transactions = [transaction('lunch', TransactionType.Expense, 'checking', 'food', '$30.00')];
    getPool.mockReturnValue(createLockingPool());

    vi.spyOn(AccountRepository.prototype, 'getByTypes').mockImplementation(async (_, types) =>
      structuredClone(accounts.filter((acc) => types.includes(acc.type)))
    );
    vi.spyOn(AccountRepository.prototype, 'update').mockImplementation(async (_, update) => {
      const acc = accounts.find((a) => a.id === update.id)!;
      Object.assign(acc, update);
      return { ...acc };
    });
    vi.spyOn(TransactionRepository.prototype, 'getById').mockImplementation(async (_, id) => {
      const found = transactions.find((trans) => trans.id === id);
      if (!found) {
        throw AppError.notFound('no transaction');
      }
      return found;
    });
    vi.spyOn(TransactionRepository.prototype, 'create').mockImplementation(async (_, trans) => trans as Transaction);
    vi.spyOn(TransactionRepository.prototype, 'update').mockImplementation(async (_, trans) => {
      transactions = transactions.map((old) => (old.id === trans.id ? (trans as Transaction) : old));
      return trans as Transaction;
    });
    vi.spyOn(TransactionRepository.prototype, 'remove').mockImplementation(async (_, id) => {
      transactions = transactions.filter((trans) => trans.id !== id);
      return undefined as never;
    });
    vi.spyOn(CashFlowRepository.prototype, 'save').mockResolvedValue();
    vi.spyOn(CashFlowRepository.prototype, 'remove').mockResolvedValue(undefined as never);
    vi.spyOn(CashFlowRepository.prototype, 'findAfterDate').mockResolvedValue([]);
    vi.spyOn(CashFlowRepository.prototype, 'removeByTransaction').mockResolvedValue([]);
    vi.spyOn(CashFlowRepository.prototype, 'getAccountIds').mockResolvedValue(['checking', 'savings']);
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

  it('keeps a removed bank account up to date, because budgets add up its cash flows', async () => {
    accounts[0].type = AccountType.Removed;
    await service().processSave(WB, { ...transactions[0], amount: '$35.00' });
    expect(balance('checking')).toBe('$65.00');
    expect(CashFlowRepository.prototype.save).toHaveBeenCalledWith(
      expect.objectContaining({ account_id: 'checking', amount: '-$35.00' })
    );

    // moving it away may not leave a cash flow behind, it would count twice
    const { removedFlows } = await service().processSave(WB, { ...transactions[0], account_from: 'savings' });
    expect(balance('checking')).toBe('$100.00');
    expect(removedFlows).toEqual([['lunch', 'checking']]);
    expect(CashFlowRepository.prototype.remove).toHaveBeenCalledWith(
      expect.objectContaining({ transaction_id: 'lunch', account_id: 'checking' })
    );
  });

  it('adds no cash flows to a removed category', async () => {
    accounts[2].type = AccountType.Removed;
    await service().processSave(WB, { ...transactions[0], amount: '$35.00' });
    expect(vi.mocked(CashFlowRepository.prototype.save).mock.calls.map(([flow]) => flow.account_id)).toEqual(['checking']);
    expect(balance('food')).toBe('$0.00');
  });

  it('removes a transaction together with a cash flow that it left on another account', async () => {
    const removeFlows = vi.mocked(CashFlowRepository.prototype.removeByTransaction);
    removeFlows.mockResolvedValue([['lunch', 'savings']]);

    expect(await service().processRemoval(WB, 'lunch')).toMatchObject({
      removedFlows: [
        ['lunch', 'checking'],
        ['lunch', 'savings'],
      ],
      removedTrans: ['lunch'],
    });
    // the other way round the database refuses
    const removeTransaction = vi.mocked(TransactionRepository.prototype.remove);
    expect(removeFlows.mock.invocationCallOrder[0]).toBeLessThan(removeTransaction.mock.invocationCallOrder[0]);
  });

  describe('at the same time', () => {
    it('counts both new transactions', async () => {
      const expense = (amount: string) => ({ ...transactions[0], id: '', amount });
      await Promise.all([service().processSave(WB, expense('$10.00')), service().processSave(WB, expense('$20.00'))]);
      expect(balance('checking')).toBe('$40.00');
    });

    it('applies two edits of one transaction one after the other', async () => {
      const moved = { ...transactions[0], account_from: 'savings' };
      const changed = { ...transactions[0], amount: '$50.00' };
      await Promise.all([service().processSave(WB, moved), service().processSave(WB, changed)]);
      // the second edit has to undo the first one
      expect(balance('savings')).toBe('$10.00');
      expect(balance('checking')).toBe('$50.00');
    });

    it('removes a transaction only once', async () => {
      const results = await Promise.allSettled([
        service().processRemoval(WB, 'lunch'),
        service().processRemoval(WB, 'lunch'),
      ]);
      expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
      expect(balance('checking')).toBe('$100.00');
    });

    it('keeps an account name that was changed during the save', async () => {
      const read = vi.mocked(AccountRepository.prototype.getByTypes).getMockImplementation()!;
      vi.mocked(AccountRepository.prototype.getByTypes).mockImplementation(async (workbookId, types) => {
        const found = await read(workbookId, types);
        accounts[0].name = 'Renamed';
        return found;
      });
      await service().processSave(WB, { ...transactions[0], id: '', amount: '$5.00' });
      expect(accounts[0]).toMatchObject({ name: 'Renamed', balance: '$65.00' });
    });
  });

  describe('restoring a removed account', () => {
    let flows: CashFlow[];
    const restore = (type: AccountType) =>
      new AccountsService(new QueryManager()).restore(WB, 'savings', { name: 'Old Savings', type });
    const ids = () => flows.map((flow) => `${flow.transaction_id} ${flow.amount}`).sort();

    beforeEach(() => {
      accounts[1].type = AccountType.Removed;
      transactions = [
        transaction('deposit', TransactionType.Transfer, 'checking', 'savings', '$50.00'),
        transaction('gift', TransactionType.Expense, 'savings', 'food', '$20.00'),
        transaction('lunch', TransactionType.Expense, 'checking', 'food', '$30.00'),
      ];
      // as if they were changed while the account was removed: another amount, a new one, and one that moved away
      flows = buildCashFlows([
        { ...transactions[0], amount: '$40.00' },
        { ...transactions[2], account_from: 'savings' },
      ]).filter((flow) => flow.account_id === 'savings') as CashFlow[];

      vi.spyOn(AccountRepository.prototype, 'getByIds').mockImplementation(async (_, wanted) =>
        structuredClone(accounts.filter((acc) => wanted.includes(acc.id)))
      );
      vi.spyOn(TransactionRepository.prototype, 'getAll').mockImplementation(async () => transactions);
      vi.spyOn(CashFlowRepository.prototype, 'getForAccount').mockImplementation(async () => [...flows]);
      const without = (id: string) => flows.filter((flow) => flow.transaction_id !== id);
      vi.mocked(CashFlowRepository.prototype.remove).mockImplementation(async (flow) => {
        flows = without(flow.transaction_id);
      });
      vi.mocked(CashFlowRepository.prototype.save).mockImplementation(async (flow) => {
        flows = [...without(flow.transaction_id), flow as CashFlow];
      });
    });

    it('corrects the balance and the cash flows of a bank account', async () => {
      const update = await restore(AccountType.Banking);
      expect(accounts[1]).toMatchObject({ name: 'Old Savings', type: AccountType.Banking, balance: '$30.00' });
      expect(ids()).toEqual(['deposit $50.00', 'gift -$20.00']);
      expect(update).toEqual({ accounts: [accounts[1]], cashFlows: flows, removedFlows: [['lunch', 'savings']] });
      expect(balance('checking')).toBe('$70.00');
    });

    it('saves only the cash flows that changed', async () => {
      await restore(AccountType.Credit);
      accounts[1].type = AccountType.Removed;
      vi.mocked(CashFlowRepository.prototype.save).mockClear();
      await restore(AccountType.Credit);
      expect(CashFlowRepository.prototype.save).not.toHaveBeenCalled();
    });

    it('changes only the name and type of a category', async () => {
      const before = ids();
      expect(await restore(AccountType.Expense)).toEqual({ accounts: [accounts[1]] });
      expect(accounts[1]).toMatchObject({ name: 'Old Savings', type: AccountType.Expense });
      expect(ids()).toEqual(before);
    });

    it('refuses an account that is not removed, and a type that is not allowed', async () => {
      await expect(restore(AccountType.Opening)).rejects.toMatchObject({ httpCode: 400 });
      accounts[1].type = AccountType.Banking;
      await expect(restore(AccountType.Credit)).rejects.toMatchObject({ httpCode: 404 });
      expect(accounts[1]).toMatchObject({ name: 'savings', type: AccountType.Banking });
    });
  });
});
