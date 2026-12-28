import { UserInfo, Workbook, WorldUpdate } from '../../types';
import { BaseClient } from './baseClient';

export class WorkbooksClient extends BaseClient {
  list(): Promise<Workbook[]> {
    return this.getJson('/api/workbooks');
  }

  getActive(): Promise<Workbook> {
    return this.getJson('/api/workbooks/active');
  }

  save(workbook: Partial<Workbook>): Promise<Workbook> {
    return this.postJson('/api/workbooks', workbook);
  }

  remove(id: string): Promise<WorldUpdate> {
    return this.delete(`/api/workbooks/${id}`);
  }

  share(id: string, email: string): Promise<WorldUpdate> {
    return this.postJson<Partial<UserInfo>, WorldUpdate>(`/api/workbooks/${id}/users`, { email });
  }

  unshare(id: string, email: string): Promise<WorldUpdate> {
    return this.delete<Partial<UserInfo>, WorldUpdate>(`/api/workbooks/${id}/users`, { email });
  }

  leave(id: string): Promise<WorldUpdate> {
    return this.postJson(`/api/workbooks/${id}/leave`, {});
  }
}
