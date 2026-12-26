import 'reflect-metadata';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PublicController } from './PublicController';

const COMMIT = '0123456789abcdef';

beforeEach(() => {
  vi.stubEnv('RENDER_GIT_COMMIT', undefined);
  vi.stubEnv('HEROKU_RELEASE_VERSION', undefined);
  vi.stubEnv('HEROKU_BUILD_COMMIT', undefined);
  vi.stubEnv('APP_ENV', undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([
  ['Render', { RENDER_GIT_COMMIT: COMMIT }, '01234567'],
  ['Heroku', { HEROKU_RELEASE_VERSION: 'v42', HEROKU_BUILD_COMMIT: COMMIT }, 'v42.01234567'],
  ['Heroku without a commit', { HEROKU_RELEASE_VERSION: 'v42' }, 'v42'],
  ['a local start', {}, 'dev'],
])('shows the version on %s', (_, env, expected) => {
  Object.entries(env).forEach(([name, value]) => vi.stubEnv(name, value));
  expect(new PublicController().getInfo().version).toBe(expected);
});

it('names a test environment, and nothing in production', () => {
  expect(new PublicController().getInfo().environment).toBeUndefined();
  vi.stubEnv('APP_ENV', 'PPE');
  expect(new PublicController().getInfo().environment).toBe('PPE');
});
