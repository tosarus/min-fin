import { ErrorRequestHandler } from 'express';

// Single terminal handler for every API error: controller actions (forwarded by
// routing-express, see makeRouter) and the middleware chain (CheckSession,
// ValidateWorkbook, body-parser). Maps AppError.httpCode / body-parser's status
// to the response code and returns a `{ message }` body the client can surface.
// 5xx details (e.g. database errors) are logged but never sent to the client.
export const handleErrors: ErrorRequestHandler = (err, _req, res, next) => {
  const status = err?.httpCode ?? err?.status ?? err?.statusCode ?? 500;
  const message = status >= 500 ? 'Internal Server Error' : (err?.message ?? 'Request failed');

  if (status >= 500) {
    console.error(err);
  }

  // headers already flushed (e.g. mid-stream) — hand back to Express to close out
  if (res.headersSent) {
    next(err);
    return;
  }

  res.status(status).json({ message });
};
