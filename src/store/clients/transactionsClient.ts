import { ExportedWorkbook, Transaction, WorldUpdate } from '../../types';
import { BaseClient } from './baseClient';

export class TransactionClient extends BaseClient {
  list(workbookId: string): Promise<Transaction[]> {
    return this.getJson(`/api/transactions/${workbookId}`);
  }

  updateCashFlows(workbookId: string): Promise<WorldUpdate> {
    return this.postJson(`/api/transactions/${workbookId}/cashflows`, {});
  }

  save(workbookId: string, trans: Partial<Transaction>): Promise<WorldUpdate> {
    return this.postJson(`/api/transactions/${workbookId}`, trans);
  }

  remove(workbookId: string, id: string): Promise<WorldUpdate> {
    return this.delete(`/api/transactions/${workbookId}/${id}`);
  }

  export(workbookId: string): Promise<ExportedWorkbook> {
    return this.getJson(`/api/transactions/${workbookId}/export`);
  }

  import(workbookId: string, file: ExportedWorkbook): Promise<WorldUpdate> {
    return this.postJson(`/api/transactions/${workbookId}/import`, file);
  }
}
