import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserInfo } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { UserRepository, WorkbookRepository } from '../repositories';
import { BankService } from './BankService';
import { UsersService } from './UsersService';
import { WorkbooksService } from './WorkbooksService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: (email: string) => email === 'fixed@test', getPool }));

const rights = { allowed: true, is_admin: false, is_fixed_admin: false, active_workbook: '' };

describe('UsersService', () => {
  let users: UserInfo[];
  const service = () => new UsersService(new QueryManager());
  const find = (email: string) => users.find((user) => user.email === email.toLowerCase());

  beforeEach(() => {
    vi.restoreAllMocks();
    const query = async () => ({ rows: [] });
    getPool.mockReturnValue({ query, connect: async () => ({ query, release: vi.fn() }) });
    users = [
      { ...rights, email: 'admin@test', name: 'Admin', picture: 'a.png', is_admin: true },
      { ...rights, email: 'former@test', name: 'Former admin', picture: '', is_admin: true, allowed: false },
      { ...rights, email: 'fixed@test', name: 'Fixed admin', picture: '', is_admin: true, is_fixed_admin: true },
      { ...rights, email: 'user@test', name: 'User', picture: 'old.png' },
      { ...rights, email: 'invited@test', name: 'invited@test', picture: '' },
      { ...rights, email: 'off@test', name: 'Off', picture: '', allowed: false },
    ];
    vi.spyOn(UserRepository.prototype, 'getAll').mockImplementation(async () => users);
    vi.spyOn(UserRepository.prototype, 'findByEmail').mockImplementation(async (email) => find(email) ?? null);
    vi.spyOn(UserRepository.prototype, 'create').mockImplementation(async (user) => ({ ...rights, ...user }) as UserInfo);
    vi.spyOn(UserRepository.prototype, 'update').mockImplementation(async (email, changes) => {
      const given = Object.entries(changes).filter(([, value]) => value !== undefined);
      return Object.assign(find(email)!, Object.fromEntries(given));
    });
    vi.spyOn(UserRepository.prototype, 'remove').mockImplementation(async (email) => {
      users = users.filter((user) => user.email !== email);
      return {} as any;
    });
  });

  describe('signIn', () => {
    const google = { email: 'user@test', name: 'Google Name', picture: 'new.png' };

    it('refuses somebody who is not invited and saves nothing', async () => {
      expect(await service().signIn({ ...google, email: 'stranger@test' })).toBeNull();
      expect(UserRepository.prototype.create).not.toHaveBeenCalled();
    });

    it('adds an admin from the settings of the server', async () => {
      users = [];
      expect(await service().signIn({ ...google, email: 'fixed@test' })).toMatchObject({ allowed: true });
    });

    it('takes the name of an invited user from Google', async () => {
      const user = await service().signIn({ ...google, email: 'Invited@Test' });
      expect(user).toMatchObject({ email: 'invited@test', name: 'Google Name', picture: 'new.png' });
    });

    it('saves a new picture and keeps the name', async () => {
      expect(await service().signIn(google)).toMatchObject({ name: 'User', picture: 'new.png' });
    });

    it('saves nothing when the picture is the same or missing', async () => {
      await service().signIn({ ...google, picture: 'old.png' });
      await service().signIn({ ...google, picture: undefined });
      expect(UserRepository.prototype.update).not.toHaveBeenCalled();
    });
  });

  describe('checkAllowed', () => {
    it('accepts an approved user', async () => {
      await expect(service().checkAllowed('user@test')).resolves.toBeUndefined();
    });

    it.each(['off@test', 'stranger@test'])('refuses %s', async (email) => {
      await expect(service().checkAllowed(email)).rejects.toMatchObject({ httpCode: 403 });
    });
  });

  describe('list', () => {
    it('shows all users only to an admin', async () => {
      expect(await service().list('admin@test')).toHaveLength(6);
      expect((await service().list('user@test')).map(({ email }) => email)).toEqual(['user@test']);
      expect((await service().list('former@test')).map(({ email }) => email)).toEqual(['former@test']);
    });

    it('signs out a user who was removed', async () => {
      await expect(service().list('stranger@test')).rejects.toMatchObject({ httpCode: 401 });
    });
  });

  describe('managing users', () => {
    it.each(['user@test', 'off@test', 'former@test'])('is refused to %s', async (email) => {
      const forbidden = { httpCode: 403 };
      await expect(service().invite(email, { email: 'new@test' })).rejects.toMatchObject(forbidden);
      await expect(service().update(email, { email: 'admin@test', name: 'x' })).rejects.toMatchObject(forbidden);
      await expect(service().remove(email, { email: 'admin@test' })).rejects.toMatchObject(forbidden);
      expect(UserRepository.prototype.create).not.toHaveBeenCalled();
      expect(UserRepository.prototype.update).not.toHaveBeenCalled();
      expect(UserRepository.prototype.remove).not.toHaveBeenCalled();
    });

    it('invites by email', async () => {
      const invited = { email: 'new@test', name: 'new@test', allowed: true };
      expect(await service().invite('admin@test', { email: ' New@Test ' })).toMatchObject(invited);
      expect(UserRepository.prototype.create).toHaveBeenCalledWith(invited);
    });

    it.each([undefined, {}, { email: 'new' }, { email: 'a b@test' }, { email: 'USER@test' }])(
      'refuses to invite %j',
      async (user) => {
        await expect(service().invite('admin@test', user)).rejects.toMatchObject({ httpCode: 400 });
      }
    );

    it('changes the rights of others', async () => {
      const { profile } = await service().update('admin@test', { email: 'off@test', allowed: true, is_admin: true });
      expect(profile).toMatchObject({ email: 'off@test', allowed: true, is_admin: true });
    });

    it('changes nothing about an admin from the settings of the server', async () => {
      const fixed = { email: 'fixed@test', allowed: false };
      await expect(service().update('admin@test', fixed)).rejects.toMatchObject({ httpCode: 400 });
      await expect(service().remove('admin@test', fixed)).rejects.toMatchObject({ httpCode: 400 });
    });

    it('never opens the workbook of another user', async () => {
      vi.spyOn(WorkbookRepository.prototype, 'getAll').mockResolvedValue([]);
      const world = await service().update('admin@test', { email: 'user@test', active_workbook: 'their-wb' });
      expect(world).toEqual({ profile: find('user@test'), workbooks: [] });
      expect(WorkbookRepository.prototype.getAll).toHaveBeenCalledWith('admin@test');
      expect(UserRepository.prototype.update).toHaveBeenCalledWith('user@test', {});
    });
  });

  it.each(['user@test', 'admin@test'])('does not let %s change their own rights', async (email) => {
    const before = { ...find(email)! };
    await service().update(email, { name: 'New', allowed: false, is_admin: !before.is_admin });
    await service().update(email, { email, allowed: false, is_admin: !before.is_admin });
    expect(find(email)).toEqual({ ...before, name: 'New' });
  });

  describe('remove', () => {
    it.each([undefined, true])(
      'deletes the user after their own workbooks, and keeps shared ones, anyway=%s',
      async (anyway) => {
        const log: string[] = [];
        const workbook = { name: '', owner: 'user@test', owner_name: '', users: [] };
        vi.spyOn(WorkbookRepository.prototype, 'getAll').mockResolvedValue([
          { ...workbook, id: 'wb-1' },
          { ...workbook, id: 'wb-2' },
          { ...workbook, id: 'shared', owner: 'admin@test' },
        ]);
        vi.spyOn(BankService.prototype, 'disconnectAll').mockImplementation(async (ids, anyway) => {
          log.push(`banks of ${ids} ${anyway}`);
        });
        vi.spyOn(WorkbooksService.prototype, 'removeDisconnected').mockImplementation(async (email, id) => {
          log.push(`${email} ${id}`);
          return {};
        });
        const getWorld = vi.spyOn(UsersService.prototype, 'getWorldUpdate').mockResolvedValue({});
        await service().remove('admin@test', { email: 'user@test', anyway });
        expect(getWorld).toHaveBeenCalledWith(find('admin@test'));
        expect(log).toEqual([`banks of wb-1,wb-2 ${!!anyway}`, 'user@test wb-1', 'user@test wb-2']);
        expect(find('user@test')).toBeUndefined();
      }
    );

    it('refuses to remove oneself or an unknown user', async () => {
      await expect(service().remove('admin@test', { email: 'admin@test' })).rejects.toMatchObject({ httpCode: 400 });
      await expect(service().remove('admin@test', { email: 'stranger@test' })).rejects.toMatchObject({ httpCode: 404 });
      await expect(service().remove('admin@test')).rejects.toMatchObject({ httpCode: 404 });
    });
  });
});
