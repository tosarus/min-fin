import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryManager } from '../database/QueryManager';
import { AccountsService } from './AccountsService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: () => false, getPool }));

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
    expect(statements).toEqual(['BEGIN', 'lock', 'update', 'delete', 'COMMIT']);
  });

  it('reports an account that does not exist', async () => {
    found = false;
    await expect(remove()).rejects.toMatchObject({ httpCode: 404 });
    expect(statements).toEqual(['BEGIN', 'lock', 'update', 'ROLLBACK']);
  });
});
