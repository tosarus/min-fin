import { Service } from 'typedi';
import { Account, AccountType, getPublicAccountTypes, WorldUpdate } from '@shared/types';
import { AppError } from '../errors';
import { AccountRepository, WorkbookRepository } from '../repositories';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';

@Service()
export class AccountsService extends BaseService {
  async getAll(workbookId: string) {
    return await this.resolve(AccountRepository).getForWorkbook(workbookId);
  }

  async save(workbookId: string, account: Partial<Account>) {
    if (!account) {
      throw AppError.badRequest('Save account: should have a body');
    }

    if (!account.name || !account.type) {
      throw AppError.badRequest('Save account: should provide name and type');
    }

    if (!getPublicAccountTypes().includes(account.type)) {
      throw AppError.badRequest('Save account: type should be allowed');
    }

    if (account.id) {
      return await this.resolve(AccountRepository).update(workbookId, account);
    } else {
      return await this.resolve(AccountRepository).create(workbookId, account);
    }
  }

  /**
   * Marks the account as removed, which hides it. It's only deleted when nothing refers to it,
   * otherwise it's kept for its transactions.
   */
  @InTransaction()
  async remove(workbookId: string, id: string): Promise<WorldUpdate> {
    // a transaction saved at the same moment has to be either finished or not started
    await this.resolve(WorkbookRepository).lock(workbookId);

    const accountRepo = this.resolve(AccountRepository);
    const updated = await accountRepo.update(workbookId, { id, type: AccountType.Removed });
    await accountRepo.removeIfUnused(workbookId, id);
    return { accounts: [updated] };
  }
}
