import 'reflect-metadata';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PublicController } from './PublicController';

const commitUrl = 'https://github.com/owner/app/commit/0123456789abcdef';
const getInfo = () => new PublicController().getInfo();

beforeEach(() => {
  vi.stubEnv('RENDER_GIT_COMMIT', '0123456789abcdef');
  vi.stubEnv('RENDER_GIT_BRANCH', 'fixes');
  vi.stubEnv('RENDER_GIT_REPO_SLUG', 'owner/app');
  vi.stubEnv('APP_ENV', undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it('shows only the commit in production', () => {
  expect(getInfo()).toEqual({ commit: '0123456', commitUrl, bankSync: false });
});

it('adds the name and the branch in a test environment', () => {
  vi.stubEnv('APP_ENV', 'PPE');
  expect(getInfo()).toEqual({ commit: '0123456', commitUrl, environment: 'PPE', branch: 'fixes', bankSync: false });
});

it('shows "dev" for a local start', () => {
  vi.stubEnv('RENDER_GIT_COMMIT', undefined);
  expect(getInfo()).toEqual({ commit: 'dev', bankSync: false });
});
