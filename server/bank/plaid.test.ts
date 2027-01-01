import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Plaid } from './plaid';

const TOKEN = 'access-sandbox-123';

describe('Plaid', () => {
  const plaid = new Plaid({
    url: 'https://plaid.test',
    redirectUri: 'https://app.test/back',
    clientId: 'client',
    secret: 'hidden',
  });
  const request = vi.fn();
  const answer = (status: number, body: unknown) => request.mockResolvedValue(Response.json(body, { status }));
  const sent = () => JSON.parse(request.mock.calls[0][1].body);

  beforeEach(() => {
    request.mockReset();
    vi.stubGlobal('fetch', request);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('asks for transactions and the consent to card statements when connecting', async () => {
    answer(200, { link_token: 'link' });
    expect(await plaid.createLinkToken('wb')).toBe('link');
    expect(request.mock.calls[0][0]).toBe('https://plaid.test/link/token/create');
    expect(sent()).toMatchObject({
      user: { client_user_id: 'wb' },
      products: ['transactions'],
      additional_consented_products: ['liabilities'],
      transactions: { days_requested: 90 },
      redirect_uri: 'https://app.test/back',
    });
  });

  it('changes an existing connection instead of adding one', async () => {
    answer(200, { link_token: 'link' });
    await plaid.createLinkToken('wb', TOKEN);
    expect(sent()).toMatchObject({ access_token: TOKEN, update: { account_selection_enabled: true } });
    expect(sent()).not.toHaveProperty('products');
  });

  describe('getting changes', () => {
    const answerPages = (...pages: object[]) =>
      pages.forEach((page) =>
        request.mockResolvedValueOnce(Response.json(page, { status: 'error_code' in page ? 400 : 200 }))
      );
    const page = (id: string, next_cursor: string, has_more = false) => ({
      added: [{ transaction_id: id }],
      modified: [],
      removed: [{ transaction_id: `old-${id}` }],
      next_cursor,
      has_more,
      transactions_update_status: 'HISTORICAL_UPDATE_COMPLETE',
    });
    const getCursors = () => request.mock.calls.map(([, { body }]) => JSON.parse(body).cursor);
    const changed = { error_code: 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION' };

    it('reads all pages of one account', async () => {
      answerPages(page('a', '1', true), page('b', '2'));
      expect(await plaid.getChanges(TOKEN, 'acc', null)).toEqual({
        transactions: [{ transaction_id: 'a' }, { transaction_id: 'b' }],
        removed: ['old-a', 'old-b'],
        cursor: '2',
        isHistoryComplete: true,
      });
      expect(getCursors()).toEqual([undefined, '1']);
      expect(sent().options).toEqual({ account_id: 'acc', include_original_description: true });
    });

    it('starts again from the first page when the data changes meanwhile', async () => {
      answerPages(page('a', '1', true), changed, page('c', '3'));
      const { cursor, transactions } = await plaid.getChanges(TOKEN, 'acc', 'start');
      expect(transactions).toEqual([{ transaction_id: 'c' }]);
      expect(cursor).toBe('3');
      expect(getCursors()).toEqual(['start', '1', 'start']);
    });

    it('gives up when it changes again and again', async () => {
      answerPages(changed, changed, changed);
      await expect(plaid.getChanges(TOKEN, 'acc', null)).rejects.toMatchObject({ code: changed.error_code });
      expect(request).toHaveBeenCalledTimes(3);
    });

    it('has no position without any transactions', async () => {
      answerPages({ ...page('a', ''), added: [], removed: [], transactions_update_status: 'NOT_READY' });
      expect(await plaid.getChanges(TOKEN, 'acc', null)).toMatchObject({ cursor: null, isHistoryComplete: false });
    });
  });

  it('accepts that a connection is already gone', async () => {
    answer(400, { error_code: 'ITEM_NOT_FOUND' });
    await expect(plaid.removeConnection(TOKEN)).resolves.toBeUndefined();
  });

  it.each(['INVALID_ACCESS_TOKEN', 'INTERNAL_SERVER_ERROR'])('reports %s without the token or the secret', async (code) => {
    answer(400, { error_code: code, error_message: `bad ${TOKEN}`, request_id: 'r1' });
    const error = await plaid.removeConnection(TOKEN).catch((e) => e);
    expect(error).toMatchObject({ code });
    const shown = JSON.stringify([String(error.stack), { ...error }, vi.mocked(console.error).mock.calls]);
    expect(shown).not.toMatch(/access-sandbox|hidden/);
    expect(shown).toContain('r1');
  });

  it.each([
    ['no answer', () => request.mockRejectedValue(new TypeError(`hidden ${TOKEN}`, { cause: { code: 'ECONNRESET' } }))],
    ['an answer that is not JSON', () => request.mockResolvedValue(new Response('<html>', { status: 502 }))],
  ])('reports %s', async (_, prepare) => {
    prepare();
    await expect(plaid.getAccounts(TOKEN)).rejects.toMatchObject({ code: 'UNREACHABLE' });
    const logged = vi.mocked(console.error).mock.calls.join();
    expect(logged).toMatch(/\/accounts\/get: (TypeError ECONNRESET|SyntaxError)$/);
  });
});
