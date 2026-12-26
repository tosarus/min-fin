import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserInfo } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { UserRepository } from '../repositories';
import { UsersService } from './UsersService';

vi.mock('../database/db', () => ({ createDb: vi.fn(), isAdmin: () => false, getPool: vi.fn() }));

describe('getOrAdd', () => {
  const google = { email: 'me@test', name: 'Google Name', picture: 'new.png' };
  const saved = { email: 'me@test', name: 'My Name', picture: 'old.png' } as UserInfo;

  const signIn = async (user: UserInfo | null, picture?: string) => {
    vi.spyOn(UserRepository.prototype, 'findByEmail').mockResolvedValue(user);
    const create = vi.spyOn(UserRepository.prototype, 'create').mockResolvedValue(saved);
    const update = vi.spyOn(UserRepository.prototype, 'update').mockResolvedValue({ ...saved, ...google });
    await new UsersService(new QueryManager()).getOrAdd({ ...google, picture });
    return { create: create.mock.calls, update: update.mock.calls };
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('adds a new user', async () => {
    expect(await signIn(null, 'new.png')).toEqual({ create: [[google]], update: [] });
  });

  it('saves a new picture and keeps the name', async () => {
    expect(await signIn(saved, 'new.png')).toEqual({ create: [], update: [['me@test', { picture: 'new.png' }]] });
  });

  it('saves nothing when the picture is the same or missing', async () => {
    expect(await signIn(saved, 'old.png')).toEqual({ create: [], update: [] });
    expect(await signIn(saved)).toEqual({ create: [], update: [] });
  });
});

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
