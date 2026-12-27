import { Service } from 'typedi';
import { buildCashFlows, centsToStr, getMinDate, updateAccounts } from '@shared/calcs';
import { Account, AccountType, CashFlowId, getAssetAccountTypes, Transaction, WorldUpdate } from '@shared/types';
import { AppError } from '../errors';
import { AccountRepository, CashFlowRepository, TransactionRepository, WorkbookRepository } from '../repositories';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';

@Service()
export class TransactionsService extends BaseService {
  async getAll(workbookId: string) {
    return this.resolve(TransactionRepository).getAll(workbookId);
  }

  @InTransaction()
  async processSave(workbookId: string, trans: Transaction): Promise<WorldUpdate> {
    if (!trans) {
      throw AppError.badRequest('Save transaction: should have a body');
    }

    if (!trans.type || !trans.description) {
      throw AppError.badRequest('Save transaction: should have type and description');
    }

    if (!trans.account_from || !trans.account_to || !trans.amount) {
      throw AppError.badRequest('Save transaction: should have from and to accounts, and amount');
    }

    await this.lockBalances(workbookId);
    const transactionRepo = this.resolve(TransactionRepository);

    const oldTrans = trans.id ? [await transactionRepo.getById(workbookId, trans.id)] : [];
    const newTrans = trans.id
      ? await transactionRepo.update(workbookId, trans)
      : await transactionRepo.create(workbookId, trans);

    const update = await this.updateAccounts(workbookId, [newTrans], oldTrans);

    return { ...update, transactions: [newTrans] };
  }

  @InTransaction()
  async processRemoval(workbookId: string, transId: string): Promise<WorldUpdate> {
    await this.lockBalances(workbookId);
    const transactionRepo = this.resolve(TransactionRepository);

    const oldTrans = await transactionRepo.getById(workbookId, transId);

    const update = await this.updateAccounts(workbookId, [], [oldTrans]);
    // the database refuses to delete a transaction while any cash flow refers to it
    const leftover = await this.resolve(CashFlowRepository).removeByTransaction(workbookId, transId);

    await transactionRepo.remove(workbookId, transId);

    return { ...update, removedFlows: [...(update.removedFlows ?? []), ...leftover], removedTrans: [transId] };
  }

  /**
   * Rebuilds cash flows and account balances from all transactions of the workbook.
   */
  @InTransaction()
  async generateCashFlows(workbookId: string): Promise<WorldUpdate> {
    await this.lockBalances(workbookId);
    const transactionRepo = this.resolve(TransactionRepository);
    const transList = await transactionRepo.getAll(workbookId);
    return await this.updateAccounts(workbookId, transList, [], true);
  }

  /**
   * Balances are read, changed and written back, so changes to one workbook have to run one by one.
   * Call it before reading anything the new balances depend on.
   */
  private lockBalances(workbookId: string) {
    return this.resolve(WorkbookRepository).lock(workbookId);
  }

  private async updateAccounts(
    workbookId: string,
    newTrans: Transaction[],
    oldTrans: Transaction[],
    resetBalances = false
  ): Promise<WorldUpdate> {
    const accountRepo = this.resolve(AccountRepository);
    const cashFlowRepo = this.resolve(CashFlowRepository);

    // budgets also add up the cash flows of removed bank accounts and cards; removed categories have none
    const withFlows = new Set(await cashFlowRepo.getAccountIds(workbookId));
    const removedAccounts = await accountRepo.getByTypes(workbookId, [AccountType.Removed]);
    const assetAccounts = [
      ...(await accountRepo.getByTypes(workbookId, getAssetAccountTypes())),
      ...removedAccounts.filter((acc) => withFlows.has(acc.id)),
    ];
    const accountIds = new Set<string>(assetAccounts.map((acc) => acc.id));

    if (resetBalances) {
      assetAccounts.forEach((acc) => (acc.balance = centsToStr(0)));
    }

    const flowsToAdd = buildCashFlows(newTrans).filter((flow) => accountIds.has(flow.account_id));
    const flowsToRemove = buildCashFlows(oldTrans).filter((flow) => accountIds.has(flow.account_id));

    const changedIds = updateAccounts(assetAccounts, flowsToAdd, flowsToRemove);
    // after a reset every balance has to be saved, even for accounts without flows
    const updatedIds = resetBalances ? accountIds : changedIds;
    const accounts = [] as Account[];
    for (const acc of assetAccounts.filter((acc) => updatedIds.has(acc.id))) {
      // only the balance, the name or type may have been changed meanwhile
      accounts.push(await accountRepo.update(workbookId, { id: acc.id, balance: acc.balance }));
    }

    const updatedFlows = new Set<string>();
    for (const flow of flowsToAdd) {
      await cashFlowRepo.save(flow);
      updatedFlows.add(flow.transaction_id + flow.account_id);
    }

    const removedFlows = [] as CashFlowId[];
    for (const flow of flowsToRemove.filter((flow) => !updatedFlows.has(flow.transaction_id + flow.account_id))) {
      await cashFlowRepo.remove(flow);
      removedFlows.push([flow.transaction_id, flow.account_id]);
    }

    const minDate = oldTrans
      .concat(newTrans)
      .map((trans) => trans.date)
      .reduce(getMinDate, new Date().toISOString());
    const cashFlows = await cashFlowRepo.findAfterDate(workbookId, [...updatedIds], minDate);

    return { accounts, cashFlows, removedFlows };
  }
}
