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

  /** With `anyway`, also if a bank of theirs can't be disconnected. */
  remove(email: string, anyway?: boolean): Promise<WorldUpdate> {
    return this.delete<{ email: string; anyway?: boolean }, WorldUpdate>('/api/users', { email, anyway });
  }
}
