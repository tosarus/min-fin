import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, AccountType, BankConnection, BankError, UserInfo, Workbook } from '@shared/types';
import { Plaid, PlaidAccount, PlaidError, getBank, setupBank } from '../bank';
import { QueryManager } from '../database/QueryManager';
import { AccountRepository, BankRepository, UserRepository, WorkbookRepository } from '../repositories';
import { BankService } from './BankService';
import { UsersService } from './UsersService';
import { WorkbooksService } from './WorkbooksService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: () => false, getPool }));

const WB = 'wb';
const OWNER = 'me@test';
const SECRET = 'x'.repeat(32);
const TOKEN = 'access-token';

const bankAccount = (id: string, account_id: string | null = null, start_date: string | null = null) => ({
  id,
  name: id,
  mask: null,
  account_id,
  start_date,
  balance: null,
  pending: null,
  credit_limit: null,
  statement_date: null,
  statement_balance: null,
  minimum_payment: null,
  payment_due_date: null,
});

describe('BankService', () => {
  let log: string[];
  let connections: BankConnection[];
  let token: string;
  const service = () => new BankService(new QueryManager());
  const repository = BankRepository.prototype;
  const setup = (encryptionSecret = SECRET) =>
    setupBank({ plaid: { url: 'https://plaid.test', redirectUri: '', clientId: 'id', secret: 's' }, encryptionSecret });

  beforeEach(() => {
    vi.restoreAllMocks();
    setup();
    log = [];
    token = getBank()!.encrypt('item', TOKEN);
    connections = [
      {
        id: 'c1',
        institution_id: 'ins',
        institution_name: 'Test Bank',
        error: null,
        synced_at: null,
        updated_at: null,
        accounts: [],
      },
    ];

    const query = async (config: string | { text: string }) => {
      const text = (typeof config === 'string' ? config : config.text).trim();
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(text)) {
        log.push(text);
      }
      return { rows: [] };
    };
    getPool.mockReturnValue({ query, connect: async () => ({ query, release: vi.fn() }) });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    vi.spyOn(WorkbookRepository.prototype, 'getById').mockResolvedValue({ id: WB, owner: OWNER } as Workbook);
    vi.spyOn(AccountRepository.prototype, 'getByTypes').mockResolvedValue(
      ['checking', 'card'].map((id) => ({ id, name: id, type: AccountType.Banking }) as Account)
    );
    vi.spyOn(repository, 'getConnections').mockImplementation(async () => structuredClone(connections));
    vi.spyOn(repository, 'getSaved').mockImplementation(async (_, id) => ({
      id,
      plaid_item_id: 'item',
      access_token: token,
      institution_id: 'ins',
      institution_name: 'Test Bank',
    }));
    vi.spyOn(repository, 'create').mockImplementation(async (_, connection) => {
      log.push('create');
      token = connection.access_token;
      return 'c1';
    });
    vi.spyOn(repository, 'saveAccounts').mockImplementation(async () => {
      log.push('save accounts');
      return { isSomeMissing: false };
    });
    vi.spyOn(repository, 'saveStatus').mockResolvedValue();
    vi.spyOn(repository, 'getOpenTransactions').mockResolvedValue([]);
    vi.spyOn(repository, 'unlink').mockImplementation(async (ids) => void log.push(`unlink ${ids}`));
    vi.spyOn(repository, 'unlinkConnection').mockImplementation(async (id) => void log.push(`unlink all of ${id}`));
    vi.spyOn(repository, 'remove').mockImplementation(async (id) => void log.push(`delete ${id}`));
    vi.spyOn(repository, 'link').mockImplementation(async (...args) => void log.push(`link ${args.join(' ')}`));
    vi.spyOn(repository, 'removeOpenTransactions').mockImplementation(
      async (ids, before) => void log.push(`drop ${ids} before ${before}`)
    );
    vi.spyOn(Plaid.prototype, 'exchangePublicToken').mockResolvedValue({ access_token: TOKEN, item_id: 'item' });
    vi.spyOn(Plaid.prototype, 'getAccounts').mockResolvedValue([]);
    vi.spyOn(Plaid.prototype, 'getStatus').mockResolvedValue({ updatedAt: null, error: null });
    vi.spyOn(Plaid.prototype, 'createLinkToken').mockResolvedValue('link');
    vi.spyOn(Plaid.prototype, 'removeConnection').mockImplementation(async () => void log.push('Plaid'));
  });

  it('lets only the owner change something', async () => {
    const calls = [
      service().createLink('other@test', WB),
      service().connect('other@test', WB, { public_token: 'p', institution_id: 'i', institution_name: 'n' }),
      service().loadAccounts('other@test', WB, 'c1'),
      service().chooseAccounts('other@test', WB, 'c1', []),
      service().disconnect('other@test', WB, 'c1', true),
    ];
    for (const call of calls) {
      await expect(call).rejects.toMatchObject({ httpCode: 403 });
    }
    expect(log.filter((entry) => !['BEGIN', 'ROLLBACK'].includes(entry))).toEqual([]);
    expect(Plaid.prototype.exchangePublicToken).not.toHaveBeenCalled();
  });

  it('is off when it is not set up, but still shows what is connected', async () => {
    setupBank(undefined);
    await expect(service().getInfo(WB)).resolves.toEqual({ connections, transactions: [] });
    await expect(service().createLink(OWNER, WB)).rejects.toMatchObject({ httpCode: 404 });
  });

  describe('connecting', () => {
    const connect = () =>
      service().connect(OWNER, WB, { public_token: 'public', institution_id: 'ins', institution_name: 'Test Bank' });

    it('saves the encrypted token before anything else is asked', async () => {
      await connect();
      expect(log).toEqual(['create', 'BEGIN', 'save accounts', 'COMMIT']);
      expect(token).not.toContain(TOKEN);
      expect(Plaid.prototype.getAccounts).toHaveBeenCalledWith(TOKEN);
    });

    it('stays connected when the accounts cannot be loaded', async () => {
      vi.mocked(Plaid.prototype.getAccounts).mockRejectedValue(new PlaidError('UNREACHABLE'));
      await expect(connect()).resolves.toEqual({ connections, transactions: [] });
      expect(log).toEqual(['create']);
    });

    it('answers the same when the request comes twice', async () => {
      const first = await connect();
      vi.mocked(repository.create).mockResolvedValue(undefined);
      await expect(connect()).resolves.toEqual(first);
      expect(Plaid.prototype.removeConnection).not.toHaveBeenCalled();
    });

    it('can be tried again when it cannot be saved', async () => {
      vi.mocked(repository.create).mockRejectedValueOnce(new Error('database'));
      await expect(connect()).rejects.toThrow('database');
      expect(log).toEqual([]);
      await connect();
      expect(log[0]).toBe('create');
    });
  });

  it('loads accounts in dollars, with the debt of a card below zero', async () => {
    const account = (type: string, current: number | null, iso_currency_code = 'USD', limit: number | null = null) =>
      ({ account_id: type, name: type, mask: '12', type, balances: { current, limit, iso_currency_code } }) as PlaidAccount;
    vi.mocked(Plaid.prototype.getAccounts).mockResolvedValue([
      account('depository', 128.11888),
      account('credit', 410.5, 'USD', 2000),
      account('credit', 0),
      account('credit', null),
      account('depository', 5, 'EUR'),
      account('loan', 9000),
      account('investment', 9000),
    ]);
    await service().loadAccounts(OWNER, WB, 'c1');
    const saved = vi.mocked(repository.saveAccounts).mock.calls[0][1];
    expect(saved.map((acc) => [acc.balance_cent, acc.credit_limit_cent])).toEqual([
      [12812, null],
      [-41050, 200000],
      [0, null],
      [null, null],
    ]);
  });

  it.each([
    [null, false, null],
    [null, true, BankError.AccountMissing],
    [BankError.SignIn, true, BankError.SignIn],
  ])('saves what is wrong, with error=%s and missing=%s', async (error, isSomeMissing, expected) => {
    vi.mocked(Plaid.prototype.getStatus).mockResolvedValue({ updatedAt: 'now', error });
    vi.mocked(repository.saveAccounts).mockResolvedValue({ isSomeMissing });
    await service().loadAccounts(OWNER, WB, 'c1');
    expect(repository.saveStatus).toHaveBeenCalledWith('c1', expected, 'now');
  });

  describe('choosing accounts', () => {
    const DATE = '2026-12-01';
    const choose = (...choices: [id: string, account: string | null, date?: string][]) =>
      service().chooseAccounts(
        OWNER,
        WB,
        'c1',
        choices.map(([id, account_id, start_date = null]) => ({ id, account_id, start_date }))
      );

    beforeEach(() => {
      connections[0].accounts = [bankAccount('a', 'checking', DATE), bankAccount('b')];
    });

    it('starts syncing from the beginning', async () => {
      await choose(['b', 'card', DATE]);
      expect(log).toEqual(['BEGIN', 'unlink b', `link b card ${DATE} true`, 'COMMIT']);
    });

    it('goes on where it was when nothing changed', async () => {
      await choose(['a', 'checking', DATE]);
      expect(log).toEqual(['BEGIN', 'unlink ', `link a checking ${DATE} false`, 'COMMIT']);
    });

    it('reads again for an earlier date, and drops what is before a later one', async () => {
      await choose(['a', 'checking', '2026-11-01']);
      expect(log).toContain('link a checking 2026-11-01 true');
      log = [];
      await choose(['a', 'checking', '2026-12-05']);
      expect(log).toEqual(expect.arrayContaining(['link a checking 2026-12-05 false', 'drop a before 2026-12-05']));
    });

    it('swaps two accounts', async () => {
      connections[0].accounts[1] = bankAccount('b', 'card', DATE);
      await choose(['a', 'card', DATE], ['b', 'checking', DATE]);
      expect(log.slice(1, -1)).toEqual(['unlink a,b', `link a card ${DATE} true`, `link b checking ${DATE} true`]);
    });

    it('stops syncing', async () => {
      await choose(['a', null]);
      expect(log).toEqual(['BEGIN', 'unlink a', 'COMMIT']);
    });

    it.each([
      ['an unknown bank account', [['x', 'card', DATE]]],
      ['an account of another workbook', [['b', 'foreign', DATE]]],
      ['no date', [['b', 'card']]],
      ['a date that does not exist', [['b', 'card', '2026-02-30']]],
      ['an account that is used twice', [['a', 'card', DATE], ['b', 'card', DATE]]], // prettier-ignore
      ['an account that another bank account already has', [['b', 'checking', DATE]]],
    ] as [string, [string, string, string?][]][])('refuses %s', async (_, choices) => {
      await expect(choose(...choices)).rejects.toMatchObject({ httpCode: 400 });
      expect(log).toEqual(['BEGIN', 'ROLLBACK']);
    });
  });

  describe('disconnecting', () => {
    it('removes the connection at Plaid first', async () => {
      await service().disconnect(OWNER, WB, 'c1');
      expect(log).toEqual(['Plaid', 'BEGIN', 'unlink all of c1', 'delete c1', 'COMMIT']);
      expect(Plaid.prototype.removeConnection).toHaveBeenCalledWith(TOKEN);
    });

    it.each([false, true])('keeps everything when Plaid refuses, anyway=%s', async (anyway) => {
      vi.mocked(Plaid.prototype.removeConnection).mockRejectedValue(new PlaidError('UNREACHABLE'));
      await expect(service().disconnect(OWNER, WB, 'c1', anyway)).rejects.toMatchObject({ httpCode: 424 });
      expect(log).toEqual([]);
    });

    it('locks the workbook', async () => {
      vi.spyOn(WorkbookRepository.prototype, 'lock').mockImplementation(async (id) => void log.push(`lock ${id}`));
      await service().disconnect(OWNER, WB, 'c1');
      expect(log.slice(0, 4)).toEqual(['Plaid', 'BEGIN', `lock ${WB}`, 'unlink all of c1']);
    });

    it('keeps everything when bank sync is switched off', async () => {
      setupBank(undefined);
      await expect(service().disconnect(OWNER, WB, 'c1', true)).rejects.toMatchObject({ httpCode: 424 });
      expect(log).toEqual([]);
      connections = [];
      await expect(service().disconnectAll([WB])).resolves.toBeUndefined();
    });

    const refuseToken = () =>
      vi.mocked(Plaid.prototype.removeConnection).mockRejectedValue(new PlaidError('INVALID_ACCESS_TOKEN'));

    it.each([
      ['the secret was changed', () => setup('y'.repeat(32))],
      ['Plaid does not accept the token', refuseToken],
    ])('only deletes it on request when %s', async (_, change) => {
      change();
      const error = await service()
        .disconnect(OWNER, WB, 'c1')
        .catch((e) => e);
      expect(error).toMatchObject({ httpCode: 409, message: expect.stringContaining('item') });
      expect(log).toEqual([]);

      await service().disconnect(OWNER, WB, 'c1', true);
      expect(log).toEqual(['BEGIN', 'unlink all of c1', 'delete c1', 'COMMIT']);
    });

    it('disconnects nothing before asking, when one of several tokens cannot be read', async () => {
      connections.push({ ...connections[0], id: 'c2' });
      const readable = token;
      vi.mocked(repository.getSaved).mockImplementation(async (_, id) => ({
        id,
        plaid_item_id: 'item',
        access_token: id === 'c1' ? readable : 'broken',
        institution_id: 'ins',
        institution_name: id,
      }));
      await expect(service().disconnectAll([WB])).rejects.toMatchObject({ httpCode: 409 });
      expect(log).toEqual([]);
      await service().disconnectAll([WB], true);
      expect(log.filter((entry) => /Plaid|delete/.test(entry))).toEqual(['Plaid', 'delete c1', 'delete c2']);
    });

    it.each([setup, () => setupBank(undefined)])('deletes a copy on PPE without Plaid', async (prepare) => {
      prepare();
      token = '';
      await service().disconnect(OWNER, WB, 'c1');
      expect(log).toEqual(['BEGIN', 'unlink all of c1', 'delete c1', 'COMMIT']);
    });

    it('shows an admin every connection that is stuck before a user is removed', async () => {
      refuseToken();
      connections.push({ ...connections[0], id: 'c2', institution_name: 'Other Bank' });
      vi.mocked(repository.getSaved).mockImplementation(async (_, id) => ({
        id,
        plaid_item_id: `item-${id}`,
        access_token: getBank()!.encrypt(`item-${id}`, TOKEN),
        institution_id: 'ins',
        institution_name: id,
      }));
      const user = (email: string, is_admin: boolean) => ({ email, is_admin, allowed: true }) as UserInfo;
      vi.spyOn(UserRepository.prototype, 'findByEmail').mockImplementation(async (email) => user(email, email !== OWNER));
      const removal = vi.spyOn(UserRepository.prototype, 'remove').mockImplementation(async () => ({}) as any);
      vi.spyOn(WorkbookRepository.prototype, 'getAll').mockResolvedValue([{ id: WB, owner: OWNER } as Workbook]);
      vi.spyOn(WorkbooksService.prototype, 'removeDisconnected').mockResolvedValue({});
      vi.spyOn(UsersService.prototype, 'getWorldUpdate').mockResolvedValue({});
      const users = new UsersService(new QueryManager());

      const error = await users.remove('admin@test', { email: OWNER }).catch((e) => e);
      expect(error).toMatchObject({ httpCode: 409, message: expect.stringMatching(/item-c1.*item-c2/) });
      expect(log).toEqual([]);
      expect(removal).not.toHaveBeenCalled();

      await users.remove('admin@test', { email: OWNER, anyway: true });
      expect(log.filter((entry) => entry.startsWith('delete'))).toEqual(['delete c1', 'delete c2']);
      expect(removal).toHaveBeenCalledWith(OWNER);
    });

    it('keeps the workbook when Plaid refuses', async () => {
      vi.mocked(Plaid.prototype.removeConnection).mockRejectedValue(new PlaidError('UNREACHABLE'));
      const removal = vi.spyOn(WorkbooksService.prototype, 'removeDisconnected').mockResolvedValue({});
      const workbooks = new WorkbooksService(new QueryManager());
      await expect(workbooks.remove(OWNER, WB)).rejects.toMatchObject({ httpCode: 424 });
      expect(removal).not.toHaveBeenCalled();
      expect(log).toEqual([]);
    });
  });
});
