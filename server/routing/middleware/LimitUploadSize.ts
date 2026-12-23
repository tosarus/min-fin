import { RequestHandler } from 'express';

export const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;

// Early check that rejects by Content-Length before the body is read; the
// `uploadLimits` in makeRouter cap what is actually parsed into memory.
// Browsers always send Content-Length for FormData.
export const limitUploadSize =
  (maxBytes: number): RequestHandler =>
  (req, res, next) => {
    const length = Number(req.headers['content-length']);
    if (!Number.isFinite(length) || length > maxBytes) {
      res.status(413).json({ message: `Upload too large (limit ${maxBytes} bytes)` });
      return;
    }
    next();
  };
