import { RequestHandler } from 'express';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_PARAMS = ['workbookId', 'id'];

// Malformed ids reaching Postgres throw `invalid input syntax for type uuid`,
// which surfaces as a 500; reject them at the routing layer with a 400 instead.
export const validateUuidParams: RequestHandler = (req, res, next) => {
  for (const name of UUID_PARAMS) {
    const value = req.params[name];
    if (value !== undefined && !UUID_RE.test(value)) {
      res.status(400).json({ message: `Invalid ${name}: ${value}` });
      return;
    }
  }
  next();
};
