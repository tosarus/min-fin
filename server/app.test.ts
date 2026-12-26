import http from 'http';
import { AddressInfo } from 'net';
import 'reflect-metadata';
import { Container } from 'typedi';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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
    vi.spyOn(process.stdout, 'write').mockReturnValue(true); // request log
    const config = createConfig();

    // tests are compiled without type metadata, so typedi can't build these itself
    const users = { checkAllowed: () => Promise.reject(AppError.forbidden('not approved')) };
    Container.set(CheckSession, new CheckSession(config.auth));
    Container.set(RequireAllowed, new RequireAllowed(users as any));
    Container.set(AuthController, new AuthController(config.auth));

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
  it.each(['/api/accounts/' + ID, '/api/budgets/' + ID, '/api/transactions/' + ID, '/api/workbooks'])(
    'refuses %s to a user who is not approved',
    async (path) => {
      expect(await status('GET', path, { cookie })).toBe(403);
      expect(await status('GET', path, {})).toBe(401);
    }
  );

  it('shows the environment variables only in a test environment, after sign-in', async () => {
    vi.stubEnv('APP_ENV', undefined);
    expect(await status('GET', '/api/environment', {})).toBe(401);
    expect(await status('GET', '/api/environment', { cookie })).toBe(404);
    vi.stubEnv('APP_ENV', 'PPE');
    // signed in, but not an admin
    expect(await status('GET', '/api/environment', { cookie })).toBe(403);
    expect(await status('GET', '/api/public/info', {})).toBe(200);
  });

  it('refuses changes from another site', async () => {
    expect(await status('POST', '/api/auth/logout', { origin: 'https://evil.test' })).toBe(403);
    expect(await status('POST', '/api/auth/logout', { origin: ORIGIN })).toBe(204);
  });
});
