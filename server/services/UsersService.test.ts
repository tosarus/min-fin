import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserInfo } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { UserRepository } from '../repositories';
import { UsersService } from './UsersService';

vi.mock('../database/db', () => ({ createDb: vi.fn(), isAdmin: () => false, getPool: vi.fn() }));

describe('checkAllowed', () => {
  const check = (user: Partial<UserInfo> | null) => {
    vi.spyOn(UserRepository.prototype, 'findByEmail').mockResolvedValue(user as UserInfo | null);
    return new UsersService(new QueryManager()).checkAllowed('me@test');
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('accepts an approved user', async () => {
    await expect(check({ allowed: true })).resolves.toBeUndefined();
  });

  it('refuses a user who is not approved', async () => {
    await expect(check({ allowed: false })).rejects.toMatchObject({ httpCode: 403 });
  });

  it('refuses a user who never opened the app', async () => {
    await expect(check(null)).rejects.toMatchObject({ httpCode: 403 });
  });
});
