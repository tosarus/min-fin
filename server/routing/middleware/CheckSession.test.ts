import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthConfig, writeLogin, writeSession } from '../../auth';
import { CheckSession } from './CheckSession';

const config = { appUrl: 'https://app.test', clientId: 'my-app', clientSecret: 'secret', sessionSecret: 'x'.repeat(32) };
const DAY = 24 * 60 * 60 * 1000;

const createCookie = (write: (res: Response) => void) => {
  let cookie = '';
  write({ cookie: (name: string, value: string) => (cookie = `${name}=${value}`) } as unknown as Response);
  return cookie;
};
const signIn = (using: AuthConfig = config) =>
  createCookie((res) => writeSession(using, res, { email: 'me@test', name: 'Me' }));

const check = (cookie?: string) => {
  const req = { headers: { cookie } } as Request;
  const next = vi.fn();
  new CheckSession(config).use(req, {} as Response, next);
  return { email: (req as any).email, error: next.mock.calls[0][0] };
};
const refused = { email: undefined, error: expect.objectContaining({ httpCode: 401 }) };

describe('CheckSession', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the email from the session', () => {
    expect(check(`other=1; ${signIn()}; last=2`)).toEqual({ email: 'me@test', error: undefined });
  });

  it('keeps the session for 30 days', () => {
    const cookie = signIn();
    vi.useFakeTimers({ now: Date.now() + 29 * DAY, toFake: ['Date'] });
    expect(check(cookie).email).toBe('me@test');
    vi.setSystemTime(Date.now() + 2 * DAY);
    expect(check(cookie)).toEqual(refused);
  });

  it.each([undefined, '', 'other=1', 'min-fin-session=', 'min-fin-session=nonsense'])('refuses the cookie %s', (cookie) => {
    expect(check(cookie)).toEqual(refused);
  });

  it('refuses a changed session', () => {
    const [header, , signature] = signIn().split('.');
    const payload = { email: 'you@test', name: 'Me', aud: 'session', exp: Date.now() };
    const changed = Buffer.from(JSON.stringify(payload)).toString('base64url');
    expect(check([header, changed, signature].join('.'))).toEqual(refused);
  });

  it('refuses a session without a signature', () => {
    const token = jwt.sign({ email: 'me@test' }, '', { algorithm: 'none', audience: 'session' });
    expect(check(`min-fin-session=${token}`)).toEqual(refused);
  });

  it('refuses a session signed with another secret', () => {
    expect(check(signIn({ ...config, sessionSecret: 'y'.repeat(32) }))).toEqual(refused);
  });

  it('refuses the cookie of an unfinished login', () => {
    const login = createCookie((res) => writeLogin(config, res, { state: 's', nonce: 'n', verifier: 'v' }));
    expect(check(login.replace('min-fin-login', 'min-fin-session'))).toEqual(refused);
  });
});
