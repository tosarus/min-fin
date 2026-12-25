import { UserInfo, WorldUpdate } from '../../types';
import { BaseClient } from './baseClient';

export class UsersClient extends BaseClient {
  authenticate(): Promise<WorldUpdate> {
    return this.getJson('/api/userinfo');
  }

  list(): Promise<UserInfo[]> {
    return this.getJson('/api/users');
  }

  update(user: Partial<UserInfo>): Promise<UserInfo> {
    return this.putJson('/api/users', user);
  }
}
