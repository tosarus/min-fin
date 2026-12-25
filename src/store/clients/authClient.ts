import { BaseClient } from './baseClient';

export class AuthClient extends BaseClient {
  /** The login goes through Google's pages, so it's opened as a page, not requested. */
  static readonly loginUrl = '/api/auth/login';

  logout(): Promise<void> {
    return this.postJsonNoReturn('/api/auth/logout', {});
  }
}
