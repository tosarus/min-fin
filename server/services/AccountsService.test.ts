import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, AccountType } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { AccountRepository } from '../repositories';
import { AccountsService } from './AccountsService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: () => false, getPool }));

describe('changing an account', () => {
  const account = { id: 'savings', name: 'New name', type: AccountType.Banking } as Account;
  const save = (saved: Account[]) => {
    vi.spyOn(AccountRepository.prototype, 'getByIds').mockResolvedValue(saved);
    return new AccountsService(new QueryManager()).save('wb', account);
  };

  beforeEach(() => {
    const query = async () => ({ rows: [] });
    getPool.mockReturnValue({ connect: async () => ({ query, release: vi.fn() }) });
    vi.spyOn(AccountRepository.prototype, 'update').mockResolvedValue(account);
  });

  afterEach(() => vi.restoreAllMocks());

  it('saves it', async () => {
    await expect(save([{ ...account, name: 'Old name' }])).resolves.toEqual(account);
  });

  it.each([[[]], [[{ ...account, type: AccountType.Removed }]]])('does not bring back a removed one', async (saved) => {
    await expect(save(saved)).rejects.toMatchObject({ httpCode: 404 });
    expect(AccountRepository.prototype.update).not.toHaveBeenCalled();
  });
});

describe('removing an account', () => {
  let statements: string[];
  let found: boolean;
  const remove = () => new AccountsService(new QueryManager()).remove('wb', 'savings');

  beforeEach(() => {
    statements = [];
    found = true;
    const query = async (config: string | { text: string }) => {
      const text = (typeof config === 'string' ? config : config.text).trim();
      statements.push(text.includes('for update') ? 'lock' : text.split(' ')[0]);
      return { rows: found && text.startsWith('update') ? [{ id: 'savings', type: 'removed', balance_cent: 1000 }] : [] };
    };
    // everything has to run on the connection of the transaction, so the pool itself can't be queried
    getPool.mockReturnValue({ connect: async () => ({ query, release: vi.fn() }) });
  });

  it('marks and deletes in one transaction, after taking the lock', async () => {
    await expect(remove()).resolves.toEqual({ accounts: [{ id: 'savings', type: 'removed', balance: '$10.00' }] });
    // the select looks for a bank account that is synced with it
    expect(statements).toEqual(['BEGIN', 'lock', 'update', 'select', 'delete', 'COMMIT']);
  });

  it('reports an account that does not exist', async () => {
    found = false;
    await expect(remove()).rejects.toMatchObject({ httpCode: 404 });
    expect(statements).toEqual(['BEGIN', 'lock', 'update', 'ROLLBACK']);
  });
});
