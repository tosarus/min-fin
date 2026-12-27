import { Account, WorldUpdate } from '../../types';
import { BaseClient } from './baseClient';

export class AccountsClient extends BaseClient {
  list(workbookId: string): Promise<Account[]> {
    return this.getJson(`/api/accounts/${workbookId}`);
  }

  save(workbookId: string, account: Partial<Account>): Promise<Account> {
    return this.postJson(`/api/accounts/${workbookId}`, account);
  }

  restore(workbookId: string, { id, ...account }: Partial<Account>): Promise<WorldUpdate> {
    return this.postJson(`/api/accounts/${workbookId}/${id}/restore`, account);
  }

  remove(workbookId: string, id: string): Promise<{ id: string }> {
    return this.delete(`/api/accounts/${workbookId}/${id}`);
  }
}
