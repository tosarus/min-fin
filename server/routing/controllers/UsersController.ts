import { Service } from 'typedi';
import { UserInfo } from '@shared/types';
import { Body, Controller, Delete, Get, Post, Put } from '@tosarus/routing-express';
import { UsersService } from '../../services';
import { CheckSession, Email } from '../middleware';

@Controller('/users', [CheckSession])
@Service()
export class UsersController {
  constructor(private users_: UsersService) {}

  @Get()
  getUsers(@Email() email: string) {
    return this.users_.list(email);
  }

  @Post()
  inviteUser(@Email() email: string, @Body() user: Partial<UserInfo>) {
    return this.users_.invite(email, user);
  }

  // the email of the user is in the body, because addresses end up in the request log
  @Delete()
  removeUser(@Email() email: string, @Body() user: Partial<UserInfo> & { anyway?: boolean }) {
    return this.users_.remove(email, user);
  }

  @Put()
  updateUser(@Email() email: string, @Body() user: Partial<UserInfo>) {
    return this.users_.update(email, user);
  }
}
