import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import createConfig from './config';

describe('createConfig', () => {
  beforeEach(() => {
    // production mode keeps createConfig from loading the local .env
    vi.stubEnv('NODE_ENV', 'production');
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
});
