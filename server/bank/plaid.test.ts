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
