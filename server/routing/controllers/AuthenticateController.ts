import { Service } from 'typedi';
import { Controller, Get } from '@tosarus/routing-express';
import { AuthUser } from '../../auth';
import { AppError } from '../../errors';
import { UsersService } from '../../services';
import { CheckSession, SessionUser } from '../middleware';

@Controller('/userinfo', [CheckSession])
@Service()
export class AuthenticateController {
  constructor(private users_: UsersService) {}

  @Get()
  async authenticate(@SessionUser() signedIn: AuthUser) {
    const user = await this.users_.signIn(signedIn);
    if (!user) {
      // removed while still signed in
      throw AppError.unauthorized('Please sign in again');
    }
    return await this.users_.getWorldUpdate(user);
  }
}
