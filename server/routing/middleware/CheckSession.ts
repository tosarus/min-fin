import { NextFunction, Request, Response } from 'express';
import { Inject, Service } from 'typedi';
import { Middleware } from '@tosarus/routing-express';
import { AuthConfig, readSession } from '../../auth';
import { AppError } from '../../errors';
import { AUTH_CONFIG } from '../injectTokens';

/** Lets only signed-in users through and sets the email for the handlers that follow. */
@Service()
export class CheckSession implements Middleware {
  constructor(@Inject(AUTH_CONFIG) private config_: AuthConfig) {}

  public use(req: Request, _res: Response, next: NextFunction) {
    const user = readSession(this.config_, req);
    if (!user) {
      return next(AppError.unauthorized('Please sign in again'));
    }
    (req as any).email = user.email;
    (req as any).user = user;
    next();
  }
}
