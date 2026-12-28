import { UserInfo, WorldUpdate } from '../../types';
import { BaseClient } from './baseClient';

export class UsersClient extends BaseClient {
  authenticate(): Promise<WorldUpdate> {
    return this.getJson('/api/userinfo');
  }

  list(): Promise<UserInfo[]> {
    return this.getJson('/api/users');
  }

  invite(email: string): Promise<UserInfo> {
    return this.postJson('/api/users', { email });
  }

  update(user: Partial<UserInfo>): Promise<WorldUpdate> {
    return this.putJson('/api/users', user);
  }

  remove(email: string): Promise<{ email: string }> {
    return this.delete('/api/users', { email });
  }
}
