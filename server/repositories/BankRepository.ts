import { centsToStr, sanitizeDate } from '@shared/calcs';
import { BankAccount, BankConnection } from '@shared/types';
import { AppError } from '../errors';
import { AbstractRepository } from './AbstractRepository';

type DbBankAccount = {
  id: string;
  connection_id: string;
  name: string;
  mask: string | null;
  account_id: string | null;
  start_date: string | null;
  balance_cent: number | null;
};

export type NewConnection = {
  plaid_item_id: string;
  /** Encrypted. */
  access_token: string;
  institution_id: string;
  institution_name: string;
};

export type SavedConnection = NewConnection & { id: string };

export type NewBankAccount = {
  plaid_account_id: string;
  name: string;
  mask: string | null;
  balance_cent: number | null;
  credit_limit_cent: number | null;
};

const convertAccount = ({ id, name, mask, account_id, start_date, balance_cent }: DbBankAccount): BankAccount => ({
  id,
  name,
  mask,
  account_id,
  start_date: start_date && sanitizeDate(start_date),
  balance: balance_cent === null ? null : centsToStr(balance_cent),
});

export class BankRepository extends AbstractRepository {
  /** All connections with their accounts, without the access tokens. */
  async getConnections(workbookId: string): Promise<BankConnection[]> {
    const connections = await this.qm().query<Omit<BankConnection, 'accounts'>>({
      text: `
select id, institution_id, institution_name, error from bank_connections
where workbook_id = $1
order by institution_name, id`,
      values: [workbookId],
    });
    const accounts = await this.qm().query<DbBankAccount>({
      text: `
select ba.* from bank_accounts ba join bank_connections bc on ba.connection_id = bc.id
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

  /** Adds or updates the accounts that the bank shows. Others are deleted, unless they are synced. */
  async saveAccounts(connectionId: string, accounts: NewBankAccount[]) {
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

  /** Removes the bank transactions that are neither linked nor skipped, all or those posted before the date. */
  async removeOpenTransactions(ids: string[], before?: string) {
    await this.qm().query({
      text: `
delete from bank_transactions bt
where bank_account_id = any($1::uuid[])
  and not skipped
  and ($2::date is null or posted_date < $2::date)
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
