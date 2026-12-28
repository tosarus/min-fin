import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, AccountType, UserInfo, Workbook } from '@shared/types';
import { QueryManager } from '../database/QueryManager';
import { AppError } from '../errors';
import {
  AccountRepository,
  BudgetRepository,
  CashFlowRepository,
  TransactionRepository,
  UserRepository,
  WorkbookRepository,
} from '../repositories';
import { UsersService } from './UsersService';
import { WorkbooksService } from './WorkbooksService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: () => false, getPool }));

const EMAIL = 'me@test';
const OTHER = 'other@test';
const FOREIGN = 'foreign-wb';
const SHARED = 'shared-wb';
const OWNED = { id: 'my-wb', name: 'Mine', owner: EMAIL, owner_name: 'Me', users: [] };
const NEW = { ...OWNED, id: 'new-wb', name: 'Default' };
const profile = (active_workbook?: string, is_admin = false) =>
  ({ email: EMAIL, allowed: true, active_workbook, is_admin }) as UserInfo;

describe('workbook ownership', () => {
  let open: Workbook[];
  let statements: string[];

  beforeEach(() => {
    vi.restoreAllMocks();
    open = [OWNED, { ...OWNED, id: SHARED, owner: OTHER }];
    statements = [];
    const query = async (cfg: string | { text: string }) => {
      statements.push(typeof cfg === 'string' ? cfg : cfg.text);
      return { rows: [] };
    };
    getPool.mockReturnValue({ query, connect: async () => ({ query, release: vi.fn() }) });

    vi.spyOn(WorkbookRepository.prototype, 'getAll').mockImplementation(async () => [...open]);
    vi.spyOn(WorkbookRepository.prototype, 'getById').mockImplementation(async (_, id) => {
      const workbook = open.find((wb) => wb.id === id);
      if (!workbook) {
        throw AppError.notFound('no workbook');
      }
      return workbook;
    });
    vi.spyOn(WorkbookRepository.prototype, 'create').mockResolvedValue(NEW);
    vi.spyOn(UserRepository.prototype, 'findByEmail').mockResolvedValue(null);
    vi.spyOn(UserRepository.prototype, 'update').mockImplementation(async (_, user) => profile(user.active_workbook));
    vi.spyOn(AccountRepository.prototype, 'getForWorkbook').mockImplementation(async (workbook_id) => [
      { id: 'opening', workbook_id, type: AccountType.Opening, name: '', balance: '0' } as Account,
    ]);
    vi.spyOn(BudgetRepository.prototype, 'getAll').mockResolvedValue([]);
    vi.spyOn(CashFlowRepository.prototype, 'getAll').mockResolvedValue([]);
    vi.spyOn(TransactionRepository.prototype, 'getAll').mockResolvedValue([]);
  });

  describe('removing a workbook', () => {
    const service = () => new WorkbooksService(new QueryManager());

    it('deletes nothing when the workbook belongs to someone else', async () => {
      await expect(service().remove(EMAIL, FOREIGN)).rejects.toMatchObject({ httpCode: 404 });
      expect(statements).toEqual(['BEGIN', 'ROLLBACK']);
    });

    it('deletes nothing when the workbook is only shared', async () => {
      await expect(service().remove(EMAIL, SHARED)).rejects.toMatchObject({ httpCode: 403 });
      expect(statements).toEqual(['BEGIN', 'ROLLBACK']);
    });

    it('deletes an owned workbook with its content', async () => {
      await expect(service().remove(EMAIL, 'my-wb')).resolves.toMatchObject({ workbooks: open });
      expect(statements.filter((s) => /^delete from (?!users)/.test(s))).toHaveLength(5);
      expect(statements.at(-1)).toBe('COMMIT');
    });
  });

  describe('sharing a workbook', () => {
    const service = () => new WorkbooksService(new QueryManager());
    const user = (email: string) => ({ email, allowed: true }) as UserInfo;
    let users: UserInfo[];

    beforeEach(() => {
      users = [profile('my-wb'), user(OTHER)];
      vi.spyOn(UserRepository.prototype, 'findByEmail').mockImplementation(
        async (email) => users.find((user) => user.email === email) ?? null
      );
      vi.spyOn(UserRepository.prototype, 'getAll').mockImplementation(async () => users);
      vi.spyOn(UserRepository.prototype, 'create').mockImplementation(async (user) => user as UserInfo);
      vi.spyOn(WorkbookRepository.prototype, 'addUser');
      vi.spyOn(WorkbookRepository.prototype, 'removeUser');
    });

    it.each([
      [SHARED, 403],
      [FOREIGN, 404],
    ])('is refused for %s, which belongs to someone else', async (id, httpCode) => {
      await expect(service().share(EMAIL, id, { email: OTHER })).rejects.toMatchObject({ httpCode });
      await expect(service().unshare(EMAIL, id, { email: OTHER })).rejects.toMatchObject({ httpCode });
      await expect(service().save(EMAIL, { ...OWNED, id })).rejects.toMatchObject({ httpCode });
      expect(statements).toEqual(['BEGIN', 'ROLLBACK', 'BEGIN', 'ROLLBACK']);
    });

    it('adds a user who is already in the list', async () => {
      await service().share(EMAIL, 'my-wb', { email: ' Other@Test ' });
      expect(WorkbookRepository.prototype.addUser).toHaveBeenCalledWith('my-wb', OTHER);
      expect(UserRepository.prototype.create).not.toHaveBeenCalled();
    });

    it('asks for approval of somebody new, also when an admin shares', async () => {
      users = [profile('my-wb', true)];
      const { userList } = await service().share(EMAIL, 'my-wb', { email: 'new@test' });
      const request = { email: 'new@test', name: 'new@test', requested_by: EMAIL };
      expect(UserRepository.prototype.create).toHaveBeenCalledWith(request);
      expect(WorkbookRepository.prototype.addUser).toHaveBeenCalledWith('my-wb', 'new@test');
      expect(userList).toBe(users);
    });

    it('shows the user list only to an admin', async () => {
      expect((await service().share(EMAIL, 'my-wb', { email: OTHER })).userList).toBeUndefined();
    });

    it.each([undefined, { email: 'typo' }, { email: 'ME@test' }])('refuses to share with %j', async (other) => {
      await expect(service().share(EMAIL, 'my-wb', other)).rejects.toMatchObject({ httpCode: 400 });
      expect(WorkbookRepository.prototype.addUser).not.toHaveBeenCalled();
    });

    it('lets the owner stop sharing, and the other person leave', async () => {
      await service().unshare(EMAIL, 'my-wb', { email: OTHER });
      await service().leave(EMAIL, SHARED);
      expect(vi.mocked(WorkbookRepository.prototype.removeUser).mock.calls).toEqual([
        ['my-wb', OTHER],
        [SHARED, EMAIL],
      ]);
    });
  });

  describe('activating a workbook', () => {
    const service = () => new UsersService(new QueryManager());

    it('rejects a workbook of someone else without saving or loading it', async () => {
      await expect(service().update(EMAIL, { active_workbook: FOREIGN })).rejects.toMatchObject({ httpCode: 404 });
      expect(UserRepository.prototype.update).not.toHaveBeenCalled();
      expect(AccountRepository.prototype.getForWorkbook).not.toHaveBeenCalled();
    });

    it.each(['my-wb', SHARED])('loads %s, which is owned or shared', async (id) => {
      const world = await service().update(EMAIL, { active_workbook: id });
      expect(world.accounts!.map((acc) => acc.workbook_id)).toEqual([id]);
    });
  });

  describe('loading the world on login', () => {
    const service = () => new UsersService(new QueryManager());

    it('falls back to an owned workbook when the saved one is foreign or deleted', async () => {
      const world = await service().getWorldUpdate(profile(FOREIGN));
      expect(world.profile!.active_workbook).toBe('my-wb');
      expect(world.accounts!.map((acc) => acc.workbook_id)).toEqual(['my-wb']);
      expect(UserRepository.prototype.update).toHaveBeenCalledWith(EMAIL, { active_workbook: 'my-wb' });
      expect(AccountRepository.prototype.getForWorkbook).not.toHaveBeenCalledWith(FOREIGN);
    });

    it('creates a default workbook for a new user', async () => {
      open = [];
      const world = await service().getWorldUpdate(profile());
      expect(world.profile!.active_workbook).toBe('new-wb');
      expect(world.workbooks).toEqual([NEW]);
    });

    it('opens a shared workbook for a user without an own one', async () => {
      open = [{ ...OWNED, id: SHARED, owner: OTHER }];
      const world = await service().getWorldUpdate(profile());
      expect(world.profile!.active_workbook).toBe(SHARED);
      expect(WorkbookRepository.prototype.create).not.toHaveBeenCalled();
    });

    it('adds the user list only for an admin', async () => {
      vi.spyOn(UserRepository.prototype, 'getAll').mockResolvedValue([profile()]);
      expect((await service().getWorldUpdate(profile('my-wb'))).userList).toBeUndefined();
      expect((await service().getWorldUpdate(profile('my-wb', true))).userList).toEqual([profile()]);
    });
  });
});
