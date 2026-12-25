import runMigrations from 'node-pg-migrate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import createConfig from '../config';
import { createDb } from './db';

vi.mock('node-pg-migrate', () => ({ default: vi.fn() }));
vi.mock('pg', () => ({
  Pool: class {
    on = () => this;
    query = async () => ({ rows: [{ db: 'test', now: 'now' }] });
  },
}));

describe('createDb startup migrations', () => {
  beforeEach(() => {
    // production mode keeps createConfig from loading the local .env
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('APP_URL', 'https://app.test');
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
    vi.stubEnv('SESSION_SECRET', 'x'.repeat(32));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.mocked(runMigrations).mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('runs migrations by default', async () => {
    vi.stubEnv('RUN_MIGRATIONS', undefined);
    await createDb(createConfig());
    expect(runMigrations).toHaveBeenCalledTimes(1);
  });

  it('skips migrations when RUN_MIGRATIONS=skip, but still connects', async () => {
    vi.stubEnv('RUN_MIGRATIONS', 'skip');
    await expect(createDb(createConfig())).resolves.toBe('test at now');
    expect(runMigrations).not.toHaveBeenCalled();
  });
});
