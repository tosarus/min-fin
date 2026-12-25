import { createHash } from 'crypto';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLoginAttempt, fetchGoogleUser, getLoginUrl } from './google';

const config = { appUrl: 'https://app.test', clientId: 'my-app', clientSecret: 'secret', sessionSecret: 'x'.repeat(32) };
const login = { state: 'state', nonce: 'nonce', verifier: 'verifier' };
const claims = {
  iss: 'https://accounts.google.com',
  aud: 'my-app',
  nonce: 'nonce',
  email: 'me@test',
  email_verified: true,
  name: 'Me',
  picture: 'me.png',
};

describe('getLoginUrl', () => {
  it('sends the one-time values to Google, but only a hash of the verifier', () => {
    const url = new URL(getLoginUrl(config, login));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'my-app',
      redirect_uri: 'https://app.test/api/auth/callback',
      response_type: 'code',
      scope: 'openid email profile',
      state: 'state',
      nonce: 'nonce',
      code_challenge: createHash('sha256').update('verifier').digest('base64url'),
      code_challenge_method: 'S256',
    });
    expect(url.search).not.toContain('=verifier');
  });

  it('uses new values for every login', () => {
    const [first, second] = [createLoginAttempt(), createLoginAttempt()];
    expect(new Set([...Object.values(first), ...Object.values(second)]).size).toBe(6);
  });
});

describe('fetchGoogleUser', () => {
  const fetchMock = vi.fn();
  const reply = (body: object, status = 200) => fetchMock.mockResolvedValue(Response.json(body, { status }));
  const replyToken = (changes: object = {}, expiresIn = 60) =>
    reply({ id_token: jwt.sign({ ...claims, ...changes }, 'google', { expiresIn }) });

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('exchanges the code for the user', async () => {
    replyToken();
    await expect(fetchGoogleUser(config, login, 'the-code')).resolves.toEqual({
      email: 'me@test',
      name: 'Me',
      picture: 'me.png',
    });
    const [url, { method, body }] = fetchMock.mock.calls[0];
    expect([url, method]).toEqual(['https://oauth2.googleapis.com/token', 'POST']);
    expect(Object.fromEntries(body)).toEqual({
      client_id: 'my-app',
      client_secret: 'secret',
      redirect_uri: 'https://app.test/api/auth/callback',
      grant_type: 'authorization_code',
      code: 'the-code',
      code_verifier: 'verifier',
    });
  });

  it('uses the email if there is no name', async () => {
    replyToken({ name: undefined });
    await expect(fetchGoogleUser(config, login, 'the-code')).resolves.toMatchObject({ name: 'me@test' });
  });

  it.each([
    ['another issuer', { iss: 'https://evil.test' }, 'not from Google'],
    ['another app', { aud: 'other-app' }, 'another app'],
    ['another login', { nonce: 'other' }, 'another login'],
    ['no nonce', { nonce: undefined }, 'another login'],
    ['an unverified email', { email_verified: false }, 'not verified'],
    ['no word on verification', { email_verified: undefined }, 'not verified'],
    ['no email', { email: undefined }, 'not verified'],
  ])('refuses a token with %s', async (_, changes, message) => {
    replyToken(changes);
    await expect(fetchGoogleUser(config, login, 'the-code')).rejects.toThrow(message);
  });

  it('refuses an expired token', async () => {
    replyToken({}, -1);
    await expect(fetchGoogleUser(config, login, 'the-code')).rejects.toThrow('expired');
  });

  it('refuses something that is not a token', async () => {
    reply({ id_token: 'nonsense' });
    await expect(fetchGoogleUser(config, login, 'the-code')).rejects.toThrow('not from Google');
  });

  it('fails when Google refuses the code', async () => {
    reply({ error: 'invalid_grant' }, 400);
    await expect(fetchGoogleUser(config, login, 'the-code')).rejects.toThrow('400 invalid_grant');
  });
});
