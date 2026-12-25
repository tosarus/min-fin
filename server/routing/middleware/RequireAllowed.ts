import { NextFunction, Request, Response } from 'express';
import { Service } from 'typedi';
import { Middleware } from '@tosarus/routing-express';
import { UsersService } from '../../services';

/** Lets only approved users through. Runs after CheckSession, which sets the email. */
@Service()
export class RequireAllowed implements Middleware {
  constructor(private users_: UsersService) {}

  public use(req: Request, res: Response, next: NextFunction) {
    this.users_
      .checkAllowed((req as any).email)
      .then(() => next())
      .catch(next);
  }
}
