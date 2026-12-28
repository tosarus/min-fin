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
const FOREIGN = 'foreign-wb';
const profile = (active_workbook?: string) => ({ email: EMAIL, allowed: true, active_workbook }) as UserInfo;

describe('workbook ownership', () => {
  let owned: Workbook[];
  let statements: string[];

  beforeEach(() => {
    vi.restoreAllMocks();
    owned = [{ id: 'my-wb', name: 'Mine' }];
    statements = [];
    const query = async (cfg: string | { text: string }) => {
      statements.push(typeof cfg === 'string' ? cfg : cfg.text);
      return { rows: [] };
    };
    getPool.mockReturnValue({ query, connect: async () => ({ query, release: vi.fn() }) });

    vi.spyOn(WorkbookRepository.prototype, 'getAll').mockImplementation(async () => [...owned]);
    vi.spyOn(WorkbookRepository.prototype, 'getById').mockImplementation(async (_, id) => {
      const workbook = owned.find((wb) => wb.id === id);
      if (!workbook) {
        throw AppError.notFound('no workbook');
      }
      return workbook;
    });
    vi.spyOn(WorkbookRepository.prototype, 'create').mockResolvedValue({ id: 'new-wb', name: 'Default' });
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

    it('deletes an owned workbook with its content', async () => {
      await expect(service().remove(EMAIL, 'my-wb')).resolves.toEqual({ id: 'my-wb' });
      expect(statements.filter((s) => s.startsWith('delete'))).toHaveLength(5);
      expect(statements.at(-1)).toBe('COMMIT');
    });
  });

  describe('activating a workbook', () => {
    const service = () => new UsersService(new QueryManager());

    it('rejects a workbook of someone else without saving or loading it', async () => {
      await expect(service().update(EMAIL, { active_workbook: FOREIGN })).rejects.toMatchObject({ httpCode: 404 });
      expect(UserRepository.prototype.update).not.toHaveBeenCalled();
      expect(AccountRepository.prototype.getForWorkbook).not.toHaveBeenCalled();
    });

    it('loads an owned workbook', async () => {
      const world = await service().update(EMAIL, { active_workbook: 'my-wb' });
      expect(world.accounts!.map((acc) => acc.workbook_id)).toEqual(['my-wb']);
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
      owned = [];
      const world = await service().getWorldUpdate(profile());
      expect(world.profile!.active_workbook).toBe('new-wb');
      expect(world.workbooks).toEqual([{ id: 'new-wb', name: 'Default' }]);
    });
  });
});
