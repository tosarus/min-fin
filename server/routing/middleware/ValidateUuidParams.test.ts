import { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { validateUuidParams } from './ValidateUuidParams';

const run = (params: Record<string, string>) => {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const next = vi.fn();
  validateUuidParams({ params } as unknown as Request, { status } as unknown as Response, next as unknown as NextFunction);
  return { status, json, next };
};

// uuid_generate_v1mc() output, as used by the migrations
const VALID_UUID = 'a1b2c3d4-e5f6-11ec-8ea0-0242ac120002';

describe('validateUuidParams', () => {
  it('passes valid uuid params through', () => {
    const { status, next } = run({ workbookId: VALID_UUID, id: VALID_UUID });
    expect(next).toHaveBeenCalledOnce();
    expect(status).not.toHaveBeenCalled();
  });

  it('accepts uppercase uuids', () => {
    const { next } = run({ workbookId: VALID_UUID.toUpperCase() });
    expect(next).toHaveBeenCalledOnce();
  });

  it('rejects a malformed workbookId with 400', () => {
    const { status, json, next } = run({ workbookId: 'not-a-uuid' });
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({ message: 'Invalid workbookId: not-a-uuid' });
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects a malformed id even when workbookId is valid', () => {
    const { status, next } = run({ workbookId: VALID_UUID, id: '123' });
    expect(status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('ignores params that are not uuid-typed', () => {
    const { status, next } = run({ type: 'expence', month: '2026-07-01' });
    expect(next).toHaveBeenCalledOnce();
    expect(status).not.toHaveBeenCalled();
  });
});
