import { Service } from 'typedi';
import { sanitizeDate, toExport } from '@shared/calcs';
import {
  AccountType,
  ExportedTransaction,
  ExportedWorkbook,
  Transaction,
  TransactionType,
  WorldUpdate,
} from '@shared/types';
import { AppError } from '../errors';
import { AccountRepository, TransactionRepository, WorkbookRepository } from '../repositories';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';
import { TransactionsService } from './TransactionsService';

@Service()
export class StorageService extends BaseService {
  async exportWorkbook(workbookId: string): Promise<ExportedWorkbook> {
    const accounts = await this.resolve(AccountRepository).getForWorkbook(workbookId);
    return toExport(accounts, await this.resolve(TransactionRepository).getAll(workbookId));
  }

  /** Adds everything from an exported file, or nothing if it fails. */
  @InTransaction()
  async importWorkbook(workbookId: string, file: ExportedWorkbook): Promise<WorldUpdate> {
    checkFile(file);
    const accountRepo = this.resolve(AccountRepository);
    const transactionRepo = this.resolve(TransactionRepository);

    // a second import at the same time has to wait, and then finds the accounts of the first one
    await this.resolve(WorkbookRepository).lock(workbookId);

    // import adds every account and transaction again, so a second run into the
    // same workbook would duplicate all of them. The hidden opening account doesn't
    // count: every active workbook gets one automatically
    const existing = await accountRepo.getForWorkbook(workbookId);
    const opening = existing.find((acc) => acc.type === AccountType.Opening);
    const count = existing.filter((acc) => acc.type !== AccountType.Opening).length;
    if (count > 0) {
      throw AppError.badRequest(
        `Import: workbook already has ${count} accounts, import is only allowed into an empty workbook`
      );
    }

    // budgets need the cash flows of removed bank accounts and cards too, so these are added as active and removed at the end
    const assetIds = new Set(file.transactions.flatMap(getAssetIds));
    const removedAssets = [] as string[];

    const ids = new Map<number, string>();
    for (const { id, name, type } of file.accounts) {
      if (type === AccountType.Opening && opening) {
        ids.set(id, opening.id);
        continue;
      }
      const isRemovedAsset = type === AccountType.Removed && assetIds.has(id);
      const added = await accountRepo.create(workbookId, { name, type: isRemovedAsset ? AccountType.Banking : type });
      ids.set(id, added.id);
      if (isRemovedAsset) {
        removedAssets.push(added.id);
      }
    }

    const transactions = [] as Transaction[];
    for (const { from, to, pending = false, recurring = false, detail = '', ...trans } of file.transactions) {
      const accounts = { account_from: ids.get(from), account_to: ids.get(to) };
      transactions.push(await transactionRepo.create(workbookId, { ...trans, ...accounts, pending, recurring, detail }));
    }

    const { cashFlows } = await this.resolve(TransactionsService).generateCashFlows(workbookId);
    for (const id of removedAssets) {
      await accountRepo.update(workbookId, { id, type: AccountType.Removed });
    }
    return { accounts: await accountRepo.getForWorkbook(workbookId), cashFlows, transactions };
  }
}

/** The sides of a transaction that are bank accounts or cards. */
function getAssetIds({ type, from, to }: ExportedTransaction) {
  switch (type) {
    case TransactionType.Expense:
      return [from];
    case TransactionType.Transfer:
      return [from, to];
    default:
      return [to];
  }
}

/** The file comes from the user's disk, so it can be anything. */
function checkFile(file: ExportedWorkbook) {
  if (!Array.isArray(file?.accounts) || !Array.isArray(file.transactions)) {
    throw AppError.badRequest("Import: this isn't a file that was exported by this version of the app");
  }
  const ids = new Set<number>();
  file.accounts.forEach((acc, index) => {
    if (!acc?.name || typeof acc.name !== 'string' || !Object.values(AccountType).includes(acc.type) || ids.has(acc.id)) {
      throw AppError.badRequest(`Import: account ${index + 1} in the file is wrong`);
    }
    ids.add(acc.id);
  });
  file.transactions.forEach((trans, index) => {
    const isValid =
      trans &&
      Object.values(TransactionType).includes(trans.type) &&
      typeof trans.description === 'string' &&
      typeof trans.date === 'string' &&
      sanitizeDate(trans.date) === trans.date &&
      /^-?\$?[\d,]+(\.\d\d?)?$/.test(trans.amount) &&
      ids.has(trans.from) &&
      ids.has(trans.to);
    if (!isValid) {
      throw AppError.badRequest(`Import: transaction ${index + 1} in the file is wrong`);
    }
  });
}
