import { BankAccountChoice, BankInfo, BankLink, NewBankConnection } from '../../types';
import { BaseClient } from './baseClient';

export class BankClient extends BaseClient {
  getInfo(workbookId: string): Promise<BankInfo> {
    return this.getJson(`/api/bank/${workbookId}`);
  }

  /** Gets what opens Plaid's window, for a new bank or for one that is connected. */
  createLink(workbookId: string, connectionId?: string): Promise<BankLink> {
    return this.postJson(`/api/bank/${workbookId}/${connectionId ? `connections/${connectionId}/link` : 'link'}`, {});
  }

  /** It can be repeated with the same token, and still adds only one connection. */
  connect(workbookId: string, connection: NewBankConnection): Promise<BankInfo> {
    return this.postJson(`/api/bank/${workbookId}/connections`, connection);
  }

  /** Gets new transactions and balances of all accounts at this bank. */
  sync(workbookId: string, id: string): Promise<BankInfo> {
    return this.postJson(`/api/bank/${workbookId}/connections/${id}/sync`, {});
  }

  loadAccounts(workbookId: string, id: string): Promise<BankInfo> {
    return this.postJson(`/api/bank/${workbookId}/connections/${id}/accounts/load`, {});
  }

  chooseAccounts(workbookId: string, id: string, choices: BankAccountChoice[]): Promise<BankInfo> {
    return this.postJson(`/api/bank/${workbookId}/connections/${id}/accounts`, choices);
  }

  disconnect(workbookId: string, id: string, anyway?: boolean): Promise<BankInfo> {
    return this.delete<{ anyway: boolean }, BankInfo>(`/api/bank/${workbookId}/connections/${id}`, { anyway });
  }
}
