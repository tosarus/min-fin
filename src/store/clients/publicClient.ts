import { AppInfo } from '../../types';
import { BaseClient } from './baseClient';

export class PublicClient extends BaseClient {
  getInfo(): Promise<AppInfo> {
    return this.getJson('/api/public/info');
  }
}
