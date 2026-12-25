import { BaseClient } from './baseClient';

export class PublicClient extends BaseClient {
  getVersion(): Promise<string> {
    return this.getJson('/api/public/version');
  }
}
