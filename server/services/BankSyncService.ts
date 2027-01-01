import { Service } from 'typedi';
import { BANK_SYNC_MINUTES, BankError, BankInfo } from '@shared/types';
import {
  BankChanges,
  getBank,
  isSupported,
  mergeTransactions,
  Plaid,
  PlaidError,
  toBankTransaction,
  toStatement,
} from '../bank';
import { AppError } from '../errors';
import { BankRepository, SavedConnection, SyncedAccount, WorkbookRepository } from '../repositories';
import { BankService } from './BankService';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';

/** Gets new transactions and balances from the banks. It never changes the transactions or accounts of the workbook. */
@Service()
export class BankSyncService extends BaseService {
  /** Syncs one bank, with all its accounts. What goes wrong at the bank is saved with its connection. */
  async sync(workbookId: string, id: string): Promise<BankInfo> {
    const plaid = getBank()?.plaid;
    if (!plaid) {
      throw AppError.notFound("Bank sync isn't set up on this server");
    }
    const repository = this.resolve(BankRepository);
    const connection = await repository.getSaved(workbookId, id);
    if (!(await repository.startSync(id))) {
      const message = `${connection.institution_name} was synced less than ${BANK_SYNC_MINUTES} minutes ago. Please wait a little`;
      throw new AppError(429, message);
    }
    await this.syncConnection(plaid, workbookId, connection);
    return await new BankService(this.getManager()).getInfo(workbookId);
  }

  private async syncConnection(plaid: Plaid, workbookId: string, connection: SavedConnection) {
    const { access_token, id, plaid_item_id } = connection;
    const errors: (string | null)[] = [];
    let updatedAt: string | null = null;
    try {
      const token = getBank()?.decrypt(plaid_item_id, access_token);
      if (!token) {
        throw new PlaidError(BankError.NoAccess);
      }
      const status = await plaid.getStatus(token);
      updatedAt = status.updatedAt;
      errors.push(status.error);
      errors.push(...(await this.readAccounts(plaid, token, workbookId, id)));
    } catch (error) {
      if (!(error instanceof PlaidError)) {
        throw error;
      }
      errors.push(error.code);
    }
    await this.resolve(BankRepository).saveStatus(id, errors.find(Boolean) ?? null, updatedAt);
  }

  /** Returns what isn't right, though the calls worked. */
  private async readAccounts(plaid: Plaid, token: string, workbookId: string, id: string) {
    const errors: string[] = [];
    const accounts = (await plaid.getAccounts(token)).filter(isSupported);
    const { isSomeMissing } = await new BankService(this.getManager()).saveAccounts(id, accounts);

    const types = new Map(accounts.map((account) => [account.account_id, account.type]));
    const synced = (await this.resolve(BankRepository).getSyncedAccounts(id)).filter((account) =>
      // for one that isn't there, Plaid answers that nothing changed
      types.has(account.plaid_account_id)
    );
    for (const account of synced) {
      const { cursor, isHistoryComplete, removed, transactions } = await plaid.getChanges(
        token,
        account.plaid_account_id,
        account.cursor
      );
      const isFull = !account.cursor;
      if (isFull && !isHistoryComplete) {
        // saved ones would look as if they were missing
        errors.push(BankError.NotReady);
      } else {
        const changes = { transactions: transactions.map(toBankTransaction), removed, isFull };
        await this.saveChanges(workbookId, id, account, changes, cursor);
      }
    }
    if (synced.some((account) => types.get(account.plaid_account_id) === 'credit')) {
      await this.readStatements(plaid, token, synced);
    }
    return isSomeMissing ? [...errors, BankError.AccountMissing] : errors;
  }

  /** Saves the changes together with the new position, so that none gets lost and none is added twice. */
  @InTransaction()
  private async saveChanges(
    workbookId: string,
    connectionId: string,
    account: SyncedAccount,
    changes: BankChanges,
    cursor: string | null
  ) {
    await this.resolve(WorkbookRepository).lock(workbookId);
    const repository = this.resolve(BankRepository);
    const current = (await repository.getSyncedAccounts(connectionId)).find(({ id }) => id === account.id);
    if (
      current?.account_id !== account.account_id ||
      current.start_date !== account.start_date ||
      current.cursor !== account.cursor
    ) {
      // the account was changed while Plaid was asked, and the changes don't fit any more. The next sync gets them
      return;
    }
    const saved = await repository.getTransactions(account.account_id);
    await repository.saveTransactions(
      workbookId,
      account,
      mergeTransactions(saved, changes, account.start_date, account.id)
    );
    await repository.saveCursor(account.id, cursor);
  }

  /** Not every bank has statements, so an error only keeps the old ones. */
  private async readStatements(plaid: Plaid, token: string, accounts: SyncedAccount[]) {
    try {
      const statements = new Map((await plaid.getStatements(token)).map((item) => [item.account_id, item]));
      for (const { plaid_account_id } of accounts) {
        await this.resolve(BankRepository).saveStatement(plaid_account_id, toStatement(statements.get(plaid_account_id)));
      }
    } catch (error) {
      if (!(error instanceof PlaidError)) {
        throw error;
      }
    }
  }
}
