import { BANK_HISTORY_DAYS } from '@shared/types';
import { PlaidConfig } from './config';

// The bank data comes from Plaid, see https://plaid.com/docs/api/
const TIMEOUT_MS = 30_000;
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
      throw new PlaidError('UNREACHABLE');
    }
    if (!response.ok) {
      const { error_code = 'UNKNOWN', request_id } = data ?? {};
      console.error(`Plaid refused ${path}: ${response.status} ${error_code}, request ${request_id}`);
      throw new PlaidError(error_code);
    }
    return data;
  }
}
