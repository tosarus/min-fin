import { Service } from 'typedi';
import { Controller, Get } from '@tosarus/routing-express';
import { AuthUser } from '../../auth';
import { UsersService } from '../../services';
import { CheckSession, SessionUser } from '../middleware';

@Controller('/userinfo', [CheckSession])
@Service()
export class AuthenticateController {
  constructor(private users_: UsersService) {}

  @Get()
  async authenticate(@SessionUser() { email, name, picture }: AuthUser) {
    const user = await this.users_.getOrAdd(email, async () => ({ email, name, picture }));
    return await this.users_.getWorldUpdate(user);
  }
}
