import { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { checkOrigin } from './CheckOrigin';

const check = (method: string, origin?: string) => {
  const next = vi.fn();
  checkOrigin('https://app.test')({ method, headers: { origin } } as Request, {} as Response, next);
  return next.mock.calls[0][0]?.httpCode ?? 'ok';
};

describe('checkOrigin', () => {
  it.each(['POST', 'PUT', 'DELETE', 'PATCH'])('accepts %s only from the app itself', (method) => {
    expect(check(method, 'https://app.test')).toBe('ok');
    expect(check(method, 'https://evil.test')).toBe(403);
    expect(check(method, 'https://app.test.evil.test')).toBe(403);
    expect(check(method, 'null')).toBe(403);
    expect(check(method)).toBe(403);
  });

  it('lets pages and reads through', () => {
    expect(check('GET')).toBe('ok');
    expect(check('HEAD', 'https://evil.test')).toBe('ok');
  });
});
