import { Service } from 'typedi';
import { buildCashFlows, centsToStr, strToCents, updateAccounts } from '@shared/calcs';
import { Account, AccountType, CashFlowId, getAssetAccountTypes, getPublicAccountTypes, WorldUpdate } from '@shared/types';
import { AppError } from '../errors';
import {
  AccountRepository,
  BankRepository,
  CashFlowRepository,
  TransactionRepository,
  WorkbookRepository,
} from '../repositories';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';

@Service()
export class AccountsService extends BaseService {
  async getAll(workbookId: string) {
    return await this.resolve(AccountRepository).getForWorkbook(workbookId);
  }

  @InTransaction()
  async save(workbookId: string, account: Partial<Account>) {
    this.validate(account);
    const accountRepo = this.resolve(AccountRepository);
    if (!account.id) {
      return await accountRepo.create(workbookId, account);
    }

    // saving also sets the type, which would bring back an account that somebody else has just removed
    await this.resolve(WorkbookRepository).lock(workbookId);
    const [saved] = await accountRepo.getByIds(workbookId, [account.id]);
    if (!saved || saved.type === AccountType.Removed) {
      throw AppError.notFound('This account was removed. Please reload the page');
    }
    return await accountRepo.update(workbookId, account);
  }

  private validate(account: Partial<Account>) {
    if (!account) {
      throw AppError.badRequest('Save account: should have a body');
    }

    if (!account.name || !account.type) {
      throw AppError.badRequest('Save account: should provide name and type');
    }

    if (!getPublicAccountTypes().includes(account.type)) {
      throw AppError.badRequest('Save account: type should be allowed');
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
    await this.resolve(BankRepository).unlinkAccount(id);
    await accountRepo.removeIfUnused(workbookId, id);
    return { accounts: [updated] };
  }

  /**
   * Brings a removed account back with the given name and type, because removing it replaced the type.
   * Its cash flows and balance are corrected, because earlier versions didn't update them while it was removed.
   */
  @InTransaction()
  async restore(workbookId: string, id: string, account: Partial<Account>): Promise<WorldUpdate> {
    this.validate(account);
    const { name, type } = account;

    // the transactions can't change until the balance is saved
    await this.resolve(WorkbookRepository).lock(workbookId);

    const accountRepo = this.resolve(AccountRepository);
    const [removed] = await accountRepo.getByIds(workbookId, [id]);
    if (removed?.type !== AccountType.Removed) {
      throw AppError.notFound(`removed account ${id} not found for workbook ${workbookId}`);
    }

    if (!getAssetAccountTypes().includes(type!)) {
      // categories have no cash flows and balance of their own
      return { accounts: [await accountRepo.update(workbookId, { id, name, type })] };
    }

    const transactions = await this.resolve(TransactionRepository).getAll(workbookId);
    const flows = buildCashFlows(transactions).filter((flow) => flow.account_id === id);

    const flowRepo = this.resolve(CashFlowRepository);
    const outdated = new Map((await flowRepo.getForAccount(workbookId, id)).map((flow) => [flow.transaction_id, flow]));
    for (const flow of flows) {
      const saved = outdated.get(flow.transaction_id);
      outdated.delete(flow.transaction_id);
      if (
        !saved ||
        saved.direction !== flow.direction ||
        saved.other_account_id !== flow.other_account_id ||
        strToCents(saved.amount) !== strToCents(flow.amount)
      ) {
        await flowRepo.save(flow);
      }
    }
    const removedFlows = [...outdated.values()].map((flow): CashFlowId => [flow.transaction_id, flow.account_id]);
    for (const flow of outdated.values()) {
      await flowRepo.remove(flow);
    }

    removed.balance = centsToStr(0);
    updateAccounts([removed], flows, []);
    const restored = await accountRepo.update(workbookId, { id, name, type, balance: removed.balance });
    return { accounts: [restored], cashFlows: await flowRepo.getForAccount(workbookId, id), removedFlows };
  }
}
