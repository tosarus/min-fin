import http from 'http';
import { AddressInfo } from 'net';
import 'reflect-metadata';
import { Container } from 'typedi';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MAX_IMPORT_SIZE } from '@shared/calcs';
import createApp from './app';
import { writeSession } from './auth';
import createConfig from './config';
import { AppError } from './errors';
import { AuthController } from './routing/controllers/AuthController';
import { CheckSession, RequireAllowed } from './routing/middleware';

const ID = '00000000-0000-0000-0000-000000000000';
const ORIGIN = 'https://app.test';

/** The whole app without a database, to check which guards are in front of the routes. */
describe('createApp', () => {
  let server: http.Server;
  let base: string;
  let cookie = '';

  beforeAll(async () => {
    // production mode keeps createConfig from loading the local .env
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('APP_URL', ORIGIN);
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
    vi.stubEnv('SESSION_SECRET', 'x'.repeat(32));
    vi.stubEnv('PLAID_CLIENT_ID', 'id');
    vi.stubEnv('PLAID_SECRET_SANDBOX', 'secret');
    vi.stubEnv('BANK_SECRET', 'x'.repeat(32));
    vi.spyOn(process.stdout, 'write').mockReturnValue(true); // request log
    const config = createConfig();

    // tests are compiled without type metadata, so typedi can't build these itself
    const users = { checkAllowed: () => Promise.reject(AppError.forbidden('not approved')) };
    Container.set(CheckSession, new CheckSession(config.auth));
    Container.set(RequireAllowed, new RequireAllowed(users as any));
    Container.set(AuthController, new AuthController(config.auth, users as any));

    writeSession(config.auth, { cookie: (name: string, value: string) => (cookie = `${name}=${value}`) } as any, {
      email: 'me@test',
      name: 'Me',
    });
    server = http.createServer(createApp(config));
    await new Promise<void>((resolve) => server.listen(0, resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const status = async (method: string, path: string, headers: Record<string, string>) =>
    (await fetch(base + path, { method, headers })).status;

  // one route per controller, as the guards are set for a whole controller
  it.each(['/api/accounts/' + ID, '/api/bank/' + ID, '/api/budgets/' + ID, '/api/transactions/' + ID, '/api/workbooks'])(
    'refuses %s to a user who is not approved',
    async (path) => {
      expect(await status('GET', path, { cookie })).toBe(403);
      expect(await status('GET', path, {})).toBe(401);
    }
  );

  it('refuses an import that is too large', async () => {
    const send = async (size: number, headers = {}) => {
      const body = JSON.stringify('x'.repeat(size - 2));
      // a stream has no Content-Length, so the server has to count
      const stream = new Blob([body]).stream();
      const init = { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, duplex: 'half' };
      return (await fetch(`${base}/api/transactions/${ID}/import`, { ...init, body: stream } as RequestInit)).status;
    };
    expect(await send(MAX_IMPORT_SIZE + 1)).toBe(413);
    expect(await send(MAX_IMPORT_SIZE + 1, { cookie })).toBe(413);
  });

  const getPolicy = async (path: string) =>
    (await fetch(base + path)).headers.get('content-security-policy')?.split(';') ?? [];

  it("allows Plaid's window on its own page only", async () => {
    const rules = [
      "script-src 'self' https://cdn.plaid.com",
      'frame-src https://cdn.plaid.com',
      "connect-src 'self' https://sandbox.plaid.com",
    ];
    const policy = await getPolicy('/connections/sign-in');
    expect(policy).toEqual(expect.arrayContaining([...rules, "default-src 'self'", "script-src-attr 'none'"]));
    for (const path of ['/', '/connections', '/connections/sign-in/more', '/api/public/info']) {
      expect((await getPolicy(path)).join()).not.toContain('plaid');
    }
  });

  it('allows profile pictures from Google and keeps the other security rules', async () => {
    const policy = await getPolicy('/api/workbooks');
    expect(policy).toContain("img-src 'self' data: https://*.googleusercontent.com");
    expect(policy).toContain("script-src 'self'");
    expect(policy).toContain("default-src 'self'");
  });

  it('refuses changes from another site', async () => {
    expect(await status('POST', '/api/auth/logout', { origin: 'https://evil.test' })).toBe(403);
    expect(await status('POST', '/api/auth/logout', { origin: ORIGIN })).toBe(204);
  });
});
