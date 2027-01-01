import { centsToStr, sanitizeDate } from '@shared/calcs';
import { BANK_SYNC_MINUTES, BankAccount, BankConnection, BankError, BankTransaction } from '@shared/types';
import { BankStatement, MergedTransactions, NewBankAccount, NewBankTransaction, SavedBankTransaction } from '../bank';
import { AppError } from '../errors';
import { AbstractRepository } from './AbstractRepository';

type DbBankAccount = BankStatement & {
  id: string;
  connection_id: string;
  plaid_account_id: string;
  name: string;
  mask: string | null;
  account_id: string | null;
  start_date: string | null;
  cursor: string | null;
  balance_cent: number | null;
  credit_limit_cent: number | null;
  /** The sum comes as text. */
  pending_cent: string | null;
};

export type NewConnection = {
  plaid_item_id: string;
  /** Encrypted. */
  access_token: string;
  institution_id: string;
  institution_name: string;
};

export type SavedConnection = NewConnection & { id: string };

/** A bank account that belongs to an account in Min Fin. */
export type SyncedAccount = {
  id: string;
  plaid_account_id: string;
  account_id: string;
  start_date: string;
  /** How far it was read. */
  cursor: string | null;
};

const toDate = (date: string | null) => date && sanitizeDate(date);
const toAmount = (cents: number | null) => (cents === null ? null : centsToStr(cents));

const convertAccount = (account: DbBankAccount): BankAccount => ({
  id: account.id,
  name: account.name,
  mask: account.mask,
  account_id: account.account_id,
  start_date: toDate(account.start_date),
  is_read: account.cursor !== null,
  balance: toAmount(account.balance_cent),
  pending: account.pending_cent && toAmount(Number(account.pending_cent)),
  credit_limit: toAmount(account.credit_limit_cent),
  statement_date: toDate(account.statement_date),
  statement_balance: toAmount(account.statement_balance_cent),
  minimum_payment: toAmount(account.minimum_payment_cent),
  payment_due_date: toDate(account.payment_due_date),
});

/** The columns of a bank transaction as the bank sends them. */
const TRANSACTION_COLUMNS = 'plaid_transaction_id, posted_date, purchase_date, amount_cent, description, merchant, pending';
const TRANSACTION_TYPES =
  'plaid_transaction_id text, posted_date date, purchase_date date, amount_cent int, description text, merchant text, pending boolean';

export class BankRepository extends AbstractRepository {
  /** All connections with their accounts, without the access tokens. */
  async getConnections(workbookId: string): Promise<BankConnection[]> {
    const connections = await this.qm().query<Omit<BankConnection, 'accounts'>>({
      text: `
select id, institution_id, institution_name, synced_at, updated_at, error from bank_connections
where workbook_id = $1
order by institution_name, id`,
      values: [workbookId],
    });
    const accounts = await this.qm().query<DbBankAccount>({
      text: `
select ba.*,
  (select sum(amount_cent) from bank_transactions where bank_account_id = ba.id and pending) as pending_cent
from bank_accounts ba join bank_connections bc on ba.connection_id = bc.id
where bc.workbook_id = $1
order by ba.name, ba.mask, ba.id`,
      values: [workbookId],
    });
    return connections.rows.map((connection) => ({
      ...connection,
      accounts: accounts.rows.filter((account) => account.connection_id === connection.id).map(convertAccount),
    }));
  }

  /** Includes the encrypted access token, so it's only for the server. */
  async getSaved(workbookId: string, id: string): Promise<SavedConnection> {
    const { rows } = await this.qm().query<SavedConnection>({
      text: `
select id, plaid_item_id, access_token, institution_id, institution_name from bank_connections
where workbook_id = $1 and id = $2`,
      values: [workbookId, id],
    });
    if (rows.length === 0) {
      throw AppError.notFound('This bank was disconnected. Please reload the page');
    }
    return rows[0];
  }

  /** Returns the new id, or undefined if the connection is saved already. */
  async create(workbookId: string, connection: NewConnection): Promise<string | undefined> {
    const { plaid_item_id, access_token, institution_id, institution_name } = connection;
    const { rows } = await this.qm().query<{ id: string }>({
      text: `
insert into bank_connections(workbook_id, plaid_item_id, access_token, institution_id, institution_name)
values($1, $2, $3, $4, $5)
on conflict (plaid_item_id) do nothing
returning id`,
      values: [workbookId, plaid_item_id, access_token, institution_id, institution_name],
    });
    return rows[0]?.id;
  }

  async remove(id: string) {
    await this.qm().query({ text: 'delete from bank_connections where id = $1', values: [id] });
  }

  /**
   * Adds or updates the accounts that the bank shows. Others are deleted, unless they are synced.
   * Those lose what the bank told about them, because it's outdated. Tells if there are any.
   */
  async saveAccounts(connectionId: string, accounts: NewBankAccount[]): Promise<{ isSomeMissing: boolean }> {
    await this.qm().query({
      text: `
delete from bank_accounts
where connection_id = $1 and account_id is null and plaid_account_id <> all($2::text[])`,
      values: [connectionId, accounts.map((account) => account.plaid_account_id)],
    });
    for (const { plaid_account_id, name, mask, balance_cent, credit_limit_cent } of accounts) {
      await this.qm().query({
        text: `
insert into bank_accounts(connection_id, plaid_account_id, name, mask, balance_cent, credit_limit_cent)
values($1, $2, $3, $4, $5, $6)
on conflict (plaid_account_id) do update
set name = excluded.name,
    mask = excluded.mask,
    balance_cent = excluded.balance_cent,
    credit_limit_cent = excluded.credit_limit_cent`,
        values: [connectionId, plaid_account_id, name, mask, balance_cent, credit_limit_cent],
      });
    }
    const { rows } = await this.qm().query({
      text: `
update bank_accounts
set balance_cent = null,
    credit_limit_cent = null,
    statement_date = null,
    statement_balance_cent = null,
    minimum_payment_cent = null,
    payment_due_date = null
where connection_id = $1 and plaid_account_id <> all($2::text[])
returning id`,
      values: [connectionId, accounts.map((account) => account.plaid_account_id)],
    });
    return { isSomeMissing: rows.length > 0 };
  }

  async saveStatement(plaidAccountId: string, statement: BankStatement) {
    const { statement_date, statement_balance_cent, minimum_payment_cent, payment_due_date } = statement;
    await this.qm().query({
      text: `
update bank_accounts
set statement_date = $2, statement_balance_cent = $3, minimum_payment_cent = $4, payment_due_date = $5
where plaid_account_id = $1`,
      values: [plaidAccountId, statement_date, statement_balance_cent, minimum_payment_cent, payment_due_date],
    });
  }

  /** Saves the result of the last call. Without a time, the old one stays. */
  async saveStatus(connectionId: string, error: string | null, updatedAt: string | null) {
    await this.qm().query({
      text: 'update bank_connections set error = $2, updated_at = coalesce($3, updated_at) where id = $1',
      values: [connectionId, error, updatedAt],
    });
  }

  /** After the accounts were chosen again. If one is still missing, the next sync tells. */
  async clearMissingAccount(connectionId: string) {
    await this.qm().query({
      text: 'update bank_connections set error = null where id = $1 and error = $2',
      values: [connectionId, BankError.AccountMissing],
    });
  }

  /** Marks the start of a sync. Returns false if another one started a short time ago, also by somebody else. */
  async startSync(id: string): Promise<boolean> {
    const { rows } = await this.qm().query({
      text: `
update bank_connections set synced_at = now()
where id = $1 and (synced_at is null or synced_at <= now() - make_interval(mins => $2))
returning id`,
      values: [id, BANK_SYNC_MINUTES],
    });
    return rows.length > 0;
  }

  async getSyncedAccounts(connectionId: string): Promise<SyncedAccount[]> {
    const { rows } = await this.qm().query<SyncedAccount>({
      text: `
select id, plaid_account_id, account_id, start_date, cursor from bank_accounts
where connection_id = $1 and account_id is not null and start_date is not null
order by id`,
      values: [connectionId],
    });
    return rows.map((row) => ({ ...row, start_date: sanitizeDate(row.start_date) }));
  }

  async saveCursor(id: string, cursor: string | null) {
    await this.qm().query({ text: 'update bank_accounts set cursor = $2 where id = $1', values: [id, cursor] });
  }

  /** The bank transactions that aren't linked or skipped. The list shows the posting date, so that's the order. */
  async getOpenTransactions(workbookId: string): Promise<BankTransaction[]> {
    const { rows } = await this.qm().query<NewBankTransaction & { id: string; account_id: string }>({
      text: `
select bt.* from bank_transactions bt
where workbook_id = $1
  and not pending
  and not skipped
  and not exists (select 1 from bank_links where bank_transaction_id = bt.id)
order by posted_date desc, purchase_date desc nulls last, description, id`,
      values: [workbookId],
    });
    return rows.map(({ id, account_id, posted_date, purchase_date, amount_cent, description, merchant }) => ({
      id,
      account_id,
      posted_date: sanitizeDate(posted_date),
      purchase_date: toDate(purchase_date),
      amount: centsToStr(amount_cent),
      description,
      merchant,
    }));
  }

  /** All that is saved for an account in Min Fin, also from earlier connections. */
  async getTransactions(accountId: string): Promise<SavedBankTransaction[]> {
    const { rows } = await this.qm().query<SavedBankTransaction>({
      text: `
select id, bank_account_id, removed, ${TRANSACTION_COLUMNS},
  skipped or exists (select 1 from bank_links where bank_transaction_id = bt.id) as decided
from bank_transactions bt
where account_id = $1
order by posted_date, id`,
      values: [accountId],
    });
    return rows.map((row) => ({
      ...row,
      posted_date: sanitizeDate(row.posted_date),
      purchase_date: toDate(row.purchase_date),
    }));
  }

  async saveTransactions(workbookId: string, { id, account_id }: SyncedAccount, merged: MergedTransactions) {
    await this.qm().query({
      text: 'delete from bank_transactions where id = any($1::uuid[])',
      values: [merged.deleted],
    });
    await this.qm().query({
      text: 'update bank_transactions set removed = true where id = any($1::uuid[])',
      values: [merged.removed],
    });
    await this.qm().query({
      text: `
update bank_transactions bt
set (${TRANSACTION_COLUMNS}) = row(${TRANSACTION_COLUMNS.split(', ')
        .map((column) => `new.${column}`)
        .join(', ')}),
    bank_account_id = $2,
    removed = false
from jsonb_to_recordset($1::jsonb) as new(id uuid, ${TRANSACTION_TYPES})
where bt.id = new.id`,
      values: [JSON.stringify(merged.changed), id],
    });
    await this.qm().query({
      text: `
insert into bank_transactions(workbook_id, account_id, bank_account_id, ${TRANSACTION_COLUMNS})
select $2, $3, $4, ${TRANSACTION_COLUMNS} from jsonb_to_recordset($1::jsonb) as new(${TRANSACTION_TYPES})`,
      values: [JSON.stringify(merged.added), workbookId, account_id, id],
    });
  }

  /** Starts or goes on syncing. With `readAgain`, the next sync reads the account from the beginning. */
  async link(id: string, accountId: string, startDate: string, readAgain: boolean) {
    await this.qm().query({
      text: `
update bank_accounts
set account_id = $2,
    start_date = $3,
    cursor = case when $4::boolean then null else cursor end
where id = $1`,
      values: [id, accountId, startDate, readAgain],
    });
  }

  /**
   * Stops syncing these bank accounts. Bank transactions that are linked or skipped are kept,
   * as from an earlier connection. The others would stay in a list that nobody updates.
   */
  async unlink(ids: string[]) {
    if (ids.length === 0) {
      return;
    }
    await this.removeOpenTransactions(ids);
    await this.qm().query({
      text: 'update bank_transactions set bank_account_id = null where bank_account_id = any($1::uuid[])',
      values: [ids],
    });
    await this.qm().query({
      text: 'update bank_accounts set account_id = null, start_date = null, cursor = null where id = any($1::uuid[])',
      values: [ids],
    });
  }

  /**
   * Removes the bank transactions that are neither linked nor skipped, all or those posted before the date.
   * Pending ones aren't posted yet, whatever their date is.
   */
  async removeOpenTransactions(ids: string[], before?: string) {
    await this.qm().query({
      text: `
delete from bank_transactions bt
where bank_account_id = any($1::uuid[])
  and not skipped
  and ($2::date is null or (posted_date < $2::date and not pending))
  and not exists (select 1 from bank_links where bank_transaction_id = bt.id)`,
      values: [ids, before ?? null],
    });
  }

  async unlinkConnection(connectionId: string) {
    await this.unlink(await this.findIds('connection_id', connectionId));
  }

  /** Stops syncing the account in Min Fin. */
  async unlinkAccount(accountId: string) {
    await this.unlink(await this.findIds('account_id', accountId));
  }

  private async findIds(column: 'connection_id' | 'account_id', value: string): Promise<string[]> {
    const { rows } = await this.qm().query<{ id: string }>({
      text: `select id from bank_accounts where ${column} = $1`,
      values: [value],
    });
    return rows.map((row) => row.id);
  }
}
