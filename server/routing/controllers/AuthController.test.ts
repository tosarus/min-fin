import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readSession } from '../../auth';
import { AuthController } from './AuthController';

const config = { appUrl: 'https://app.test', clientId: 'my-app', clientSecret: 'secret', sessionSecret: 'x'.repeat(32) };

/** Keeps the cookies between requests like a browser and remembers the last redirect. */
class Browser {
  cookies: Record<string, string> = {};
  options: Record<string, any> = {};
  location = '';

  request(query: object = {}) {
    const cookie = Object.entries(this.cookies)
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
    return { headers: { cookie }, query } as unknown as Request;
  }

  response() {
    return {
      cookie: (name: string, value: string, options: object) => {
        this.cookies[name] = value;
        this.options[name] = options;
      },
      clearCookie: (name: string) => delete this.cookies[name],
      redirect: (location: string) => (this.location = location),
    } as unknown as Response;
  }
}

describe('AuthController', () => {
  const signIn = vi.fn();
  const controller = new AuthController(config, { signIn } as any);
  let browser: Browser;
  let google: URLSearchParams;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    signIn.mockReset().mockImplementation(async (user) => user);
    browser = new Browser();
    controller.login(browser.response());
    google = new URL(browser.location).searchParams;
    vi.stubGlobal('fetch', async () => {
      const claims = { iss: 'accounts.google.com', aud: 'my-app', nonce: google.get('nonce') };
      const user = { email: 'me@test', email_verified: true, name: 'Me' };
      return globalThis.Response.json({ id_token: jwt.sign({ ...claims, ...user }, 'google', { expiresIn: 60 }) });
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const callback = (query: object) => controller.callback(browser.request(query), browser.response());
  const session = () => readSession(config, browser.request());

  it('signs in and out', async () => {
    await callback({ code: 'code', state: google.get('state') });
    expect(browser.location).toBe('/');
    expect(session()).toMatchObject({ email: 'me@test', name: 'Me' });

    controller.logout(browser.response());
    expect(browser.cookies).toEqual({});
  });

  it('refuses somebody who is not invited', async () => {
    signIn.mockResolvedValue(null);
    await callback({ code: 'code', state: google.get('state') });
    expect(browser.location).toBe('/?login=denied');
    expect(session()).toBeUndefined();
  });

  it('uses the saved email, not the one from Google', async () => {
    signIn.mockResolvedValue({ email: 'saved@test' });
    await callback({ code: 'code', state: google.get('state') });
    expect(session()).toMatchObject({ email: 'saved@test', name: 'Me' });
  });

  it('reports a failure to look up the user', async () => {
    signIn.mockRejectedValue(new Error('no database'));
    await callback({ code: 'code', state: google.get('state') });
    expect(browser.location).toBe('/?login=failed');
    expect(session()).toBeUndefined();
  });

  it('keeps scripts and other sites away from the cookies', async () => {
    await callback({ code: 'code', state: google.get('state') });
    const safe = { httpOnly: true, secure: true, sameSite: 'lax' };
    expect(browser.options['min-fin-login']).toMatchObject({ ...safe, path: '/api/auth' });
    expect(browser.options['min-fin-session']).toMatchObject({ ...safe, path: '/' });
  });

  it('refuses an answer with a wrong or missing state', async () => {
    await callback({ code: 'code', state: 'wrong' });
    expect(browser.location).toBe('/?login=failed');
    expect(session()).toBeUndefined();

    controller.login(browser.response());
    await callback({ code: 'code' });
    expect(browser.location).toBe('/?login=failed');
    expect(session()).toBeUndefined();
  });

  it('refuses an answer to a login that was not started here', async () => {
    browser.cookies = {};
    await callback({ code: 'code', state: google.get('state') });
    expect(browser.location).toBe('/?login=failed');
    expect(session()).toBeUndefined();
  });

  it('accepts an answer only once', async () => {
    const query = { code: 'code', state: google.get('state') };
    await callback(query);
    await callback(query);
    expect(browser.location).toBe('/?login=failed');
  });

  it('refuses an answer after 10 minutes', async () => {
    vi.useFakeTimers({ now: Date.now() + 11 * 60 * 1000, toFake: ['Date'] });
    await callback({ code: 'code', state: google.get('state') });
    expect(browser.location).toBe('/?login=failed');
  });

  it('goes back quietly when the login is cancelled', async () => {
    await callback({ error: 'access_denied', state: google.get('state') });
    expect(browser.location).toBe('/');
    expect(session()).toBeUndefined();
  });

  it('reports a login that Google refused', async () => {
    vi.stubGlobal('fetch', async () => globalThis.Response.json({ error: 'invalid_grant' }, { status: 400 }));
    await callback({ code: 'code', state: google.get('state') });
    expect(browser.location).toBe('/?login=failed');
    expect(session()).toBeUndefined();
  });
});
