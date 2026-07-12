import { RequestHandler } from 'express';

// The multer instance inside @tosarus/routing-express buffers uploads in memory
// and exposes no `limits` option, so cap multipart requests by Content-Length
// before the body is read. Browsers always send Content-Length for FormData.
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
