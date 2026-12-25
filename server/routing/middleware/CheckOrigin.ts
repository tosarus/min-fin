import { RequestHandler } from 'express';
import { AppError } from '../../errors';

const READ_ONLY = ['GET', 'HEAD', 'OPTIONS'];

/**
 * The browser adds the session cookie by itself, so requests that change data
 * must also come from our own pages. Browsers always send the origin with them.
 */
export const checkOrigin =
  (appUrl: string): RequestHandler =>
  (req, _res, next) => {
    if (READ_ONLY.includes(req.method) || req.headers.origin === appUrl) {
      return next();
    }
    next(AppError.forbidden(`Requests are only accepted from ${appUrl}`));
  };
