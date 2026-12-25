import { HttpError } from '@tosarus/routing-express';

/**
 * Application error carrying an HTTP status code. The `handleErrors` middleware
 * maps `httpCode` to the response status, so throwing these from services or
 * repositories yields proper 4xx codes with a clean `{ message }` JSON body.
 * Anything else that is thrown surfaces as a generic 500.
 */
export class AppError extends HttpError {
  constructor(httpCode: number, message: string) {
    super(httpCode, message);
    this.name = 'AppError';
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static badRequest(message: string) {
    return new AppError(400, message);
  }

  static unauthorized(message: string) {
    return new AppError(401, message);
  }

  static forbidden(message: string) {
    return new AppError(403, message);
  }

  static notFound(message: string) {
    return new AppError(404, message);
  }
}
