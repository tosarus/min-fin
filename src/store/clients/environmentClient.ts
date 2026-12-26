import { BaseClient } from './baseClient';

export class EnvironmentClient extends BaseClient {
  getVariables(): Promise<Record<string, string>> {
    return this.getJson('/api/environment');
  }
}
