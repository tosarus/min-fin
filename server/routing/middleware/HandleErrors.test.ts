import { NextFunction, Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../errors';
import { handleErrors } from './HandleErrors';

const run = (err: unknown, headersSent = false) => {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const next = vi.fn();
  handleErrors(err, {} as Request, { status, json, headersSent } as unknown as Response, next as unknown as NextFunction);
  return { status, json, next };
};

describe('handleErrors', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps AppError.httpCode to the response status with a { message } body', () => {
    const { status, json, next } = run(AppError.badRequest('bad input'));
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({ message: 'bad input' });
    expect(next).not.toHaveBeenCalled();
  });

  it('honours a 404 from AppError.notFound', () => {
    const { status, json } = run(AppError.notFound('no workbook'));
    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({ message: 'no workbook' });
  });

  it('reads body-parser-style status/statusCode', () => {
    const { status } = run({ status: 401, message: 'jwt expired' });
    expect(status).toHaveBeenCalledWith(401);
  });

  it('defaults unknown errors to 500, logging the details but not sending them', () => {
    const err = new Error('relation "users" does not exist');
    const { status, json } = run(err);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ message: 'Internal Server Error' });
    expect(console.error).toHaveBeenCalledWith(err);
  });

  it('handles a thrown string', () => {
    const { status, json } = run('legacy string throw');
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ message: 'Internal Server Error' });
    expect(console.error).toHaveBeenCalledWith('legacy string throw');
  });

  it('delegates to next when headers are already sent', () => {
    const err = new Error('too late');
    const { status, next } = run(err, true);
    expect(status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(err);
  });
});
