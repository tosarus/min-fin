import { BANK_HISTORY_DAYS, BankError } from '@shared/types';
import { PlaidConfig } from './config';

// The bank data comes from Plaid, see https://plaid.com/docs/api/
const TIMEOUT_MS = 30_000;
/** The most that Plaid allows. */
const PAGE_SIZE = 500;
const MAX_TRIES = 3;
/** The script with Plaid's window. */
export const PLAID_SCRIPT = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js';
const ACCOUNT_TYPES = { depository: { account_subtypes: ['all'] }, credit: { account_subtypes: ['all'] } };

export type PlaidAccount = {
  account_id: string;
  name: string;
  mask: string | null;
  type: string;
  balances: {
    /** What is in the account. At a card, it's the debt. */
    current: number | null;
    limit: number | null;
    iso_currency_code: string | null;
  };
};

export type PlaidTransaction = {
  transaction_id: string;
  /** When it was posted. While it's pending, when it happened. */
  date: string;
  /** When it happened, if the bank tells. */
  authorized_date: string | null;
  /** Above zero when it leaves the account. Some have more than two decimals. */
  amount: number;
  name: string;
  /** The bank's text. */
  original_description: string | null;
  merchant_name: string | null;
  pending: boolean;
};

export type PlaidStatement = {
  account_id: string | null;
  last_statement_issue_date: string | null;
  last_statement_balance: number | null;
  minimum_payment_amount: number | null;
  next_payment_due_date: string | null;
};

type PlaidChanges = {
  added: PlaidTransaction[];
  modified: PlaidTransaction[];
  removed: { transaction_id: string }[];
  next_cursor: string;
  has_more: boolean;
  transactions_update_status: string;
};

/** Holds only Plaid's code, never what was sent. */
export class PlaidError extends Error {
  constructor(public code: string) {
    super(`Plaid: ${code}`);
    this.name = 'PlaidError';
  }
}

export class Plaid {
  constructor(private config_: PlaidConfig) {}

  /** Creates a short-lived token for Plaid's window. With an access token, the window changes that connection. */
  async createLinkToken(workbookId: string, accessToken?: string): Promise<string> {
    const { link_token } = await this.post<{ link_token: string }>('/link/token/create', {
      // Plaid doesn't want an email here
      user: { client_user_id: workbookId },
      client_name: 'Min Fin',
      country_codes: ['US'],
      language: 'en',
      redirect_uri: this.config_.redirectUri,
      // the user agrees to card statements from the start, they only cost something once they are read
      additional_consented_products: ['liabilities'],
      ...(accessToken
        ? { access_token: accessToken, update: { account_selection_enabled: true } }
        : {
            products: ['transactions'],
            transactions: { days_requested: BANK_HISTORY_DAYS },
            account_filters: ACCOUNT_TYPES,
          }),
    });
    return link_token;
  }

  /** Exchanges the token from Plaid's window for the one that opens the connection from now on. */
  async exchangePublicToken(publicToken: string) {
    return await this.post<{ access_token: string; item_id: string }>('/item/public_token/exchange', {
      public_token: publicToken,
    });
  }

  async getAccounts(accessToken: string): Promise<PlaidAccount[]> {
    return (await this.post<{ accounts: PlaidAccount[] }>('/accounts/get', { access_token: accessToken })).accounts;
  }

  /** Tells when Plaid last reached the bank, and what is wrong with the connection. */
  async getStatus(accessToken: string): Promise<{ updatedAt: string | null; error: string | null }> {
    const { item, status } = await this.post<{
      item: { error: { error_code: string } | null };
      status: { transactions: { last_successful_update: string | null } | null } | null;
    }>('/item/get', { access_token: accessToken });
    return { updatedAt: status?.transactions?.last_successful_update ?? null, error: item.error?.error_code ?? null };
  }

  /**
   * Gets what changed in an account since the cursor, or everything without one. The new cursor is empty for an account
   * without transactions. An account of another connection gives an empty answer, not an error.
   */
  async getChanges(accessToken: string, accountId: string, cursor: string | null) {
    for (let tries = 1; ; tries++) {
      try {
        return await this.readChanges(accessToken, accountId, cursor);
      } catch (error) {
        // the data changed between two pages, and then all of them have to be read again
        const isChanged = error instanceof PlaidError && error.code === 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION';
        if (!isChanged || tries === MAX_TRIES) {
          throw error;
        }
      }
    }
  }

  private async readChanges(accessToken: string, accountId: string, cursor: string | null) {
    const transactions: PlaidTransaction[] = [];
    const removed: string[] = [];
    let page: PlaidChanges;
    let next = cursor;
    do {
      page = await this.post<PlaidChanges>('/transactions/sync', {
        access_token: accessToken,
        ...(next && { cursor: next }),
        count: PAGE_SIZE,
        options: { account_id: accountId, include_original_description: true },
      });
      transactions.push(...page.added, ...page.modified);
      removed.push(...page.removed.map((trans) => trans.transaction_id));
      next = page.next_cursor;
    } while (page.has_more);
    return {
      transactions,
      removed,
      cursor: next || null,
      /** Without the full history, something that is missing may only not be there yet. */
      isHistoryComplete: page.transactions_update_status === 'HISTORICAL_UPDATE_COMPLETE',
    };
  }

  /** Gets the statements of the cards. On a paid plan, the first call makes the connection cost more. */
  async getStatements(accessToken: string): Promise<PlaidStatement[]> {
    const { liabilities } = await this.post<{ liabilities: { credit: PlaidStatement[] | null } }>('/liabilities/get', {
      access_token: accessToken,
    });
    return liabilities.credit ?? [];
  }

  async removeConnection(accessToken: string) {
    try {
      await this.post('/item/remove', { access_token: accessToken });
    } catch (error) {
      // it's gone already, for example when an earlier try failed after this step
      if (!(error instanceof PlaidError && error.code === 'ITEM_NOT_FOUND')) {
        throw error;
      }
    }
  }

  private async post<T>(path: string, body: object): Promise<T> {
    const { url, clientId, secret } = this.config_;
    let response: Response;
    let data: any;
    try {
      response = await fetch(url + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'PLAID-CLIENT-ID': clientId, 'PLAID-SECRET': secret },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      data = await response.json();
    } catch (error: any) {
      // not the whole error, which could quote what was sent
      console.error(`Plaid can't be reached for ${path}: ${[error?.name, error?.cause?.code].filter(Boolean).join(' ')}`);
      throw new PlaidError(BankError.Unreachable);
    }
    if (!response.ok) {
      const { error_code = 'UNKNOWN', request_id } = data ?? {};
      console.error(`Plaid refused ${path}: ${response.status} ${error_code}, request ${request_id}`);
      throw new PlaidError(error_code);
    }
    return data;
  }
}
