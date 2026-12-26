import 'reflect-metadata';
import { afterEach, expect, it, vi } from 'vitest';
import { EnvironmentController } from './EnvironmentController';

vi.mock('../../database', () => ({ isAdmin: (email: string) => email === 'admin@test' }));

const get = (email: string) => new EnvironmentController().getVariables(email);
const refusal = (httpCode: number) => expect.objectContaining({ httpCode });

afterEach(() => {
  vi.unstubAllEnvs();
});

it('gives an admin all variables of a test environment', () => {
  vi.stubEnv('APP_ENV', 'PPE');
  vi.stubEnv('SESSION_SECRET', 'secret');
  expect(get('admin@test')).toEqual({ ...process.env });
  expect(get('admin@test')).toMatchObject({ APP_ENV: 'PPE', SESSION_SECRET: 'secret' });
});

it('refuses everybody else', () => {
  vi.stubEnv('APP_ENV', 'PPE');
  expect(() => get('user@test')).toThrow(refusal(403));
});

it("doesn't exist in production", () => {
  vi.stubEnv('APP_ENV', undefined);
  expect(() => get('admin@test')).toThrow(refusal(404));
});
