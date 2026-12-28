import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountType, BudgetAccount } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { BudgetRepository, WorkbookRepository } from '../repositories';
import { BudgetsService } from './BudgetsService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: () => false, getPool }));

const WB = 'wb';
const NOVEMBER = '2026-11-01';
const DECEMBER = '2026-12-01';

describe('copying budgets from the previous month', () => {
  let budgets: BudgetAccount[];
  let calls: string[];
  const add = (account_id: string, month: string, amount: string) => {
    const budget = { id: `b${budgets.length + 1}`, workbook_id: WB, account_id, month, amount };
    budgets.push(budget);
    return { ...budget };
  };
  const december = () =>
    budgets.filter((budget) => budget.month === DECEMBER).map(({ account_id, amount }) => `${account_id} ${amount}`);
  const copy = () => new BudgetsService(new QueryManager()).copyFromPrevious(WB, AccountType.Expense, DECEMBER);

  beforeEach(() => {
    vi.restoreAllMocks();
    budgets = [];
    calls = [];
    const query = async () => ({ rows: [] });
    getPool.mockReturnValue({ connect: async () => ({ query, release: vi.fn() }) });

    vi.spyOn(WorkbookRepository.prototype, 'lock').mockImplementation(async () => void calls.push('lock'));
    vi.spyOn(BudgetRepository.prototype, 'getAllByMonth').mockImplementation(async (_, __, month) => {
      calls.push('read');
      return structuredClone(budgets.filter((budget) => budget.month === month));
    });
    vi.spyOn(BudgetRepository.prototype, 'create').mockImplementation(async (_, { account_id, month, amount }) =>
      add(account_id!, month!, amount!)
    );

    add('food', NOVEMBER, '$400.00');
    add('car', NOVEMBER, '$90.00');
  });

  it('copies every budget', async () => {
    await copy();
    expect(december()).toEqual(['food $400.00', 'car $90.00']);
  });

  it('adds nothing the second time, but still returns the budgets of the month', async () => {
    const first = await copy();
    const second = await copy();
    expect(december()).toEqual(['food $400.00', 'car $90.00']);
    // the page only uses the second answer after a double click
    expect(second).toEqual(first);
  });

  it('keeps what was already planned and adds the rest', async () => {
    add('food', DECEMBER, '$500.00');
    await copy();
    expect(december()).toEqual(['food $500.00', 'car $90.00']);
  });

  it('copies a duplicated budget once', async () => {
    add('food', NOVEMBER, '$400.00');
    await copy();
    expect(december()).toEqual(['food $400.00', 'car $90.00']);
  });

  it('locks the workbook before reading, so a double click runs one by one', async () => {
    await copy();
    expect(calls[0]).toBe('lock');
  });
});
