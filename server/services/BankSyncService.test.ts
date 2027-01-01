import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BankError } from '@shared/types';
import { getBank, Plaid, PlaidAccount, PlaidError, PlaidStatement, PlaidTransaction, setupBank } from '../bank';
import { QueryManager } from '../database/QueryManager';
import { AppError } from '../errors';
import { BankRepository, SyncedAccount } from '../repositories';
import { BankSyncService } from './BankSyncService';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));
vi.mock('../database/db', () => ({ createDb: vi.fn(), isFixedAdmin: () => false, getPool }));

const WB = 'wb';
const START = '2026-12-01';

const bankAccount = (account_id: string, type = 'depository') =>
  ({
    account_id,
    name: account_id,
    mask: null,
    type,
    balances: { current: 1, limit: null, iso_currency_code: 'USD' },
  }) as PlaidAccount;

const trans = (transaction_id: string, changes: Partial<PlaidTransaction> = {}): PlaidTransaction => ({
  transaction_id,
  date: '2026-12-20',
  authorized_date: '2026-12-18',
  amount: 5.25,
  name: 'Shop',
  original_description: 'SHOP 0423',
  merchant_name: 'Shop',
  pending: false,
  ...changes,
});

type Changes = Awaited<ReturnType<Plaid['getChanges']>>;
const answer = (changes: Partial<Changes> = {}): Changes => ({
  transactions: [],
  removed: [],
  cursor: 'next',
  isHistoryComplete: true,
  ...changes,
});

describe('BankSyncService', () => {
  let log: string[];
  let synced: SyncedAccount[];
  let isSomeMissing: boolean;
  /** What Plaid answers for each account. */
  let changes: Record<string, () => Changes>;
  const repository = BankRepository.prototype;
  const sync = () => new BankSyncService(new QueryManager()).sync(WB, 'c1');
  const getSavedStatus = () => vi.mocked(repository.saveStatus).mock.calls.map(([, error]) => error);

  beforeEach(() => {
    vi.restoreAllMocks();
    setupBank({
      plaid: { url: 'https://plaid.test', redirectUri: '', clientId: 'id', secret: 's' },
      encryptionSecret: 'x'.repeat(32),
    });
    log = [];
    isSomeMissing = false;
    const row = { start_date: START, cursor: null };
    synced = [
      { ...row, id: 'b1', plaid_account_id: 'checking', account_id: 'acc-1' },
      { ...row, id: 'b2', plaid_account_id: 'card', account_id: 'acc-2', cursor: 'old' },
    ];
    changes = { checking: answer, card: answer };

    const query = async (config: string | { text: string }) => {
      const text = (typeof config === 'string' ? config : config.text).trim();
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(text)) {
        log.push(text);
      }
      return { rows: [] };
    };
    getPool.mockReturnValue({ query, connect: async () => ({ query, release: vi.fn() }) });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    vi.spyOn(repository, 'startSync').mockResolvedValue(true);
    vi.spyOn(repository, 'getSaved').mockImplementation(async (_, id) => ({
      id,
      plaid_item_id: id,
      access_token: getBank()!.encrypt(id, `token-${id}`),
      institution_id: 'ins',
      institution_name: 'Test Bank',
    }));
    vi.spyOn(repository, 'saveAccounts').mockImplementation(async () => ({ isSomeMissing }));
    vi.spyOn(repository, 'getSyncedAccounts').mockImplementation(async () => structuredClone(synced));
    vi.spyOn(repository, 'getTransactions').mockResolvedValue([]);
    vi.spyOn(repository, 'saveTransactions').mockImplementation(async (_, { id }, merged) => {
      log.push(`${id}: ${merged.added.map((item) => item.plaid_transaction_id)}`);
    });
    vi.spyOn(repository, 'saveCursor').mockImplementation(async (id, cursor) => void log.push(`${id} at ${cursor}`));
    vi.spyOn(repository, 'saveStatement').mockResolvedValue();
    vi.spyOn(repository, 'saveStatus').mockResolvedValue();
    vi.spyOn(Plaid.prototype, 'getStatus').mockResolvedValue({ updatedAt: '2026-12-31T10:00:00Z', error: null });
    vi.spyOn(Plaid.prototype, 'getAccounts').mockResolvedValue([bankAccount('checking'), bankAccount('card')]);
    vi.spyOn(Plaid.prototype, 'getChanges').mockImplementation(async (_, id) => changes[id]());
    vi.spyOn(Plaid.prototype, 'getStatements').mockResolvedValue([]);
  });

  /** Without the accounts themselves, which are saved first. */
  const getSteps = () => log.slice(2);

  it('saves the changes of each account together with the new position', async () => {
    changes.checking = () => answer({ transactions: [trans('a'), trans('b')], cursor: 'c-1' });
    changes.card = () => answer({ transactions: [trans('c')], cursor: 'c-2' });
    await sync();
    expect(getSteps()).toEqual(['BEGIN', 'b1: a,b', 'b1 at c-1', 'COMMIT', 'BEGIN', 'b2: c', 'b2 at c-2', 'COMMIT']);
    expect(vi.mocked(Plaid.prototype.getChanges).mock.calls).toEqual([
      ['token-c1', 'checking', null],
      ['token-c1', 'card', 'old'],
    ]);
    expect(repository.saveStatus).toHaveBeenCalledWith('c1', null, '2026-12-31T10:00:00Z');
  });

  it("turns Plaid's sign around and uses the text of the bank", async () => {
    changes.checking = () =>
      answer({
        transactions: [trans('a'), trans('b', { amount: -12.34567, original_description: null, authorized_date: null })],
      });
    await sync();
    const { added } = vi.mocked(repository.saveTransactions).mock.calls[0][2];
    expect(added).toEqual([
      {
        plaid_transaction_id: 'a',
        posted_date: '2026-12-20',
        purchase_date: '2026-12-18',
        amount_cent: -525,
        description: 'SHOP 0423',
        merchant: 'Shop',
        pending: false,
      },
      expect.objectContaining({ amount_cent: 1235, description: 'Shop', purchase_date: null }),
    ]);
  });

  it('keeps the position when there is nothing new', async () => {
    changes.card = () => answer({ cursor: 'old' });
    await sync();
    expect(getSteps().slice(-3)).toEqual(['b2: ', 'b2 at old', 'COMMIT']);
  });

  it('saves nothing of an account before its full history is there', async () => {
    changes.checking = () => answer({ transactions: [trans('a')], isHistoryComplete: false });
    changes.card = () => answer({ transactions: [trans('c')], isHistoryComplete: false });
    await sync();
    // the other one was read before, so these are only changes
    expect(getSteps()).toEqual(['BEGIN', 'b2: c', 'b2 at next', 'COMMIT']);
    expect(getSavedStatus()).toEqual([BankError.NotReady]);
  });

  it('keeps what was saved before a failure, and reports it', async () => {
    changes.card = () => {
      throw new PlaidError(BankError.Unreachable);
    };
    await sync();
    expect(getSteps()).toEqual(['BEGIN', 'b1: ', 'b1 at next', 'COMMIT']);
    expect(getSavedStatus()).toEqual([BankError.Unreachable]);
  });

  it('saves no position when the transactions cannot be saved', async () => {
    vi.mocked(repository.saveTransactions).mockRejectedValue(new Error('database'));
    await expect(sync()).rejects.toThrow('database');
    expect(getSteps()).toEqual(['BEGIN', 'ROLLBACK']);
  });

  it('leaves out an account that the bank does not show, and reports it', async () => {
    isSomeMissing = true;
    vi.mocked(Plaid.prototype.getAccounts).mockResolvedValue([bankAccount('card')]);
    await sync();
    expect(getSteps()).toEqual(['BEGIN', 'b2: ', 'b2 at next', 'COMMIT']);
    expect(getSavedStatus()).toEqual([BankError.AccountMissing]);
  });

  it.each([
    ['belongs to another account', { account_id: 'acc-3' }],
    ['starts on another day', { start_date: '2026-11-01' }],
    ['was read by somebody else', { cursor: 'newer' }],
    ['is not synced any more', undefined],
  ])('drops the answer when the bank account meanwhile %s', async (_, change) => {
    changes.checking = () => {
      synced = change ? [{ ...synced[0], ...change }, synced[1]] : [synced[1]];
      return answer({ transactions: [trans('a')] });
    };
    await sync();
    expect(getSteps()).toEqual(['BEGIN', 'COMMIT', 'BEGIN', 'b2: ', 'b2 at next', 'COMMIT']);
  });

  it('reports that the bank needs a new sign-in, with the time of its data', async () => {
    vi.mocked(Plaid.prototype.getStatus).mockResolvedValue({ updatedAt: '2026-12-30T10:00:00Z', error: BankError.SignIn });
    vi.mocked(Plaid.prototype.getAccounts).mockRejectedValue(new PlaidError(BankError.SignIn));
    await sync();
    expect(log).toEqual([]);
    expect(repository.saveStatus).toHaveBeenCalledWith('c1', BankError.SignIn, '2026-12-30T10:00:00Z');
  });

  it('reports a copy on PPE, which has no access token', async () => {
    const getSaved = vi.mocked(repository.getSaved).getMockImplementation()!;
    vi.mocked(repository.getSaved).mockImplementation(async (wb, id) => ({ ...(await getSaved(wb, id)), access_token: '' }));
    await sync();
    expect(getSavedStatus()).toEqual([BankError.NoAccess]);
    expect(Plaid.prototype.getStatus).not.toHaveBeenCalled();
  });

  it('refuses a second sync too soon, or without the settings', async () => {
    vi.mocked(repository.startSync).mockResolvedValue(false);
    await expect(sync()).rejects.toMatchObject({ httpCode: 429, message: expect.stringContaining('Test Bank') });
    expect(Plaid.prototype.getStatus).not.toHaveBeenCalled();
    setupBank(undefined);
    await expect(sync()).rejects.toMatchObject({ httpCode: 404 });
  });

  it('refuses a bank of another workbook', async () => {
    vi.mocked(repository.getSaved).mockRejectedValue(AppError.notFound('disconnected'));
    await expect(sync()).rejects.toMatchObject({ httpCode: 404 });
    expect(repository.startSync).not.toHaveBeenCalled();
  });

  describe('statements', () => {
    const statement: PlaidStatement = {
      account_id: 'card',
      last_statement_issue_date: '2026-12-14',
      last_statement_balance: 812.44,
      minimum_payment_amount: 35,
      next_payment_due_date: '2027-01-08',
    };

    it('are only asked for when a card is synced', async () => {
      await sync();
      expect(Plaid.prototype.getStatements).not.toHaveBeenCalled();
    });

    it('are saved with the debt below zero', async () => {
      vi.mocked(Plaid.prototype.getAccounts).mockResolvedValue([bankAccount('checking'), bankAccount('card', 'credit')]);
      vi.mocked(Plaid.prototype.getStatements).mockResolvedValue([statement]);
      await sync();
      expect(vi.mocked(repository.saveStatement).mock.calls).toContainEqual([
        'card',
        {
          statement_date: '2026-12-14',
          statement_balance_cent: -81244,
          minimum_payment_cent: 3500,
          payment_due_date: '2027-01-08',
        },
      ]);
    });

    it('do not stop the sync when the bank has none', async () => {
      vi.mocked(Plaid.prototype.getAccounts).mockResolvedValue([bankAccount('card', 'credit')]);
      vi.mocked(Plaid.prototype.getStatements).mockRejectedValue(new PlaidError('PRODUCTS_NOT_SUPPORTED'));
      await sync();
      expect(repository.saveStatement).not.toHaveBeenCalled();
      expect(getSavedStatus()).toEqual([null]);
    });
  });
});
