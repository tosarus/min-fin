import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import createConfig from './config';

describe('createConfig', () => {
  beforeEach(() => {
    // production mode keeps createConfig from loading the local .env
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('APP_URL', 'https://app.test');
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
    vi.stubEnv('SESSION_SECRET', 'x'.repeat(32));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    [undefined, 1],
    ['', 1],
    ['0', 0],
    ['3', 3],
  ])('reads TRUST_PROXY=%s as %i proxies', (value, expected) => {
    vi.stubEnv('TRUST_PROXY', value);
    expect(createConfig().server.trustProxy).toBe(expected);
  });

  it.each(['true', '-1', '1.5', '10.0.0.1'])('refuses to start with TRUST_PROXY=%s', (value) => {
    vi.stubEnv('TRUST_PROXY', value);
    expect(() => createConfig()).toThrow('TRUST_PROXY');
  });

  it.each(['APP_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'SESSION_SECRET'])(
    'refuses to start without %s',
    (name) => {
      vi.stubEnv(name, '');
      vi.stubEnv('RENDER_EXTERNAL_URL', undefined);
      expect(() => createConfig()).toThrow(`${name} is not set`);
    }
  );

  it('refuses to start with a short SESSION_SECRET', () => {
    vi.stubEnv('SESSION_SECRET', 'x'.repeat(31));
    expect(() => createConfig()).toThrow('at least 32 characters');
  });

  it.each([
    ['https://app.test/', undefined, 'https://app.test'],
    ['', 'https://min-fin.onrender.com', 'https://min-fin.onrender.com'],
    ['https://app.test', 'https://min-fin.onrender.com', 'https://app.test'],
  ])('reads APP_URL=%s with RENDER_EXTERNAL_URL=%s as %s', (appUrl, renderUrl, expected) => {
    vi.stubEnv('APP_URL', appUrl);
    vi.stubEnv('RENDER_EXTERNAL_URL', renderUrl);
    expect(createConfig().auth.appUrl).toBe(expected);
  });

  describe('bank sync', () => {
    beforeEach(() => {
      vi.stubEnv('PLAID_ENV', undefined);
      vi.stubEnv('PLAID_CLIENT_ID', 'client');
      vi.stubEnv('PLAID_SECRET_SANDBOX', 'sandbox');
      vi.stubEnv('PLAID_SECRET_PRODUCTION', 'production');
      vi.stubEnv('BANK_SECRET', 'x'.repeat(32));
    });

    it.each([undefined, '', 'sandbox', 'production'])('uses the right banks with PLAID_ENV=%s', (value) => {
      vi.stubEnv('PLAID_ENV', value);
      vi.stubEnv('APP_URL', 'https://app.test/');
      const expected = value || 'sandbox';
      expect(createConfig().bank?.plaid).toEqual({
        url: `https://${expected}.plaid.com`,
        redirectUri: 'https://app.test/connections/sign-in',
        clientId: 'client',
        secret: expected,
      });
    });

    it.each(['PLAID_CLIENT_ID', 'PLAID_SECRET_SANDBOX', 'BANK_SECRET'])('is off without %s', (name) => {
      vi.stubEnv(name, '');
      expect(createConfig().bank).toBeUndefined();
    });

    it('refuses to start with another PLAID_ENV or a short BANK_SECRET', () => {
      vi.stubEnv('BANK_SECRET', 'x'.repeat(31));
      expect(() => createConfig()).toThrow('BANK_SECRET should have at least 32');
      vi.stubEnv('PLAID_ENV', 'development');
      expect(() => createConfig()).toThrow('PLAID_ENV should be');
    });
  });

  it.each(['app.test', 'localhost:3000', 'app.test:443', 'ftp://app.test'])('refuses to start with APP_URL=%s', (value) => {
    vi.stubEnv('APP_URL', value);
    expect(() => createConfig()).toThrow('full address');
  });
});
