export interface AppInfo {
  /** Start of the commit that is running, 'dev' for a local start. */
  commit: string;
  /** The page of the commit on GitHub. */
  commitUrl?: string;
  /** Name of a test environment such as PPE, not set in production. */
  environment?: string;
  /** Only set in a test environment. */
  branch?: string;
  /** Whether bank sync is set up on the server. */
  bankSync: boolean;
}

export interface UserInfo {
  email: string;
  name: string;
  picture: string;
  is_admin: boolean;
  /** An admin from the server's settings. Can't be changed or removed in the app, so that somebody always has access. */
  is_fixed_admin: boolean;
  allowed: boolean;
  active_workbook: string;
  /** The user who shared a workbook with this new user. It's empty once an admin has allowed the new user. */
  requested_by?: string | null;
}

/** Somebody a workbook is shared with. */
export type WorkbookUser = Pick<UserInfo, 'email' | 'name' | 'allowed'>;

export interface Workbook {
  id: string;
  name: string;
  /** Email of the owner. */
  owner: string;
  owner_name: string;
  /** The people it's shared with. Only the owner gets this list, it's empty for others. */
  users: WorkbookUser[];
}

export enum AccountType {
  Income = 'income',
  // misspelled in the database
  Expense = 'expence',
  Banking = 'banking',
  Credit = 'credit',
  Opening = 'opening',
  Removed = 'removed',
}

export interface Account {
  id: string;
  workbook_id: string;
  name: string;
  type: AccountType;
  balance: string;
}

export enum TransactionType {
  Income = 'income',
  // misspelled in the database
  Expense = 'expence',
  Transfer = 'transfer',
  Opening = 'opening',
}

export interface Transaction {
  id: string;
  workbook_id: string;
  date: string;
  type: TransactionType;
  description: string;
  detail?: string;
  order: number;
  amount: string;
  account_from: string;
  account_to: string;
  pending: boolean;
  recurring: boolean;
  tag?: string;
}

export enum FlowDirection {
  From = 'from',
  To = 'to',
}

export interface CashFlow {
  workbook_id: string;
  transaction_id: string;
  account_id: string;
  other_account_id: string;
  direction: FlowDirection;
  date: string;
  type: TransactionType;
  description: string;
  detail: string;
  order: number;
  amount: string;
  balance: string;
  pending: boolean;
  recurring: boolean;
  tag: string;
}

export type CashFlowId = [transaction_id: string, account_id: string];

export interface BudgetAccount {
  id: string;
  workbook_id: string;
  account_id: string;
  amount: string;
  month: string;
}

/** An account at a bank. */
export interface BankAccount {
  id: string;
  name: string;
  /** The last digits of its number. */
  mask: string | null;
  /** The account in Min Fin, empty if it isn't synced. */
  account_id: string | null;
  /** What the bank posted earlier is ignored. */
  start_date: string | null;
  /** Whether its transactions were read since the account or the start was chosen. Never for one without any. */
  is_read: boolean;
  /** All below are empty if the bank doesn't tell. A debt is below zero. */
  balance: string | null;
  /** The total of what isn't posted yet. */
  pending: string | null;
  credit_limit: string | null;
  statement_date: string | null;
  statement_balance: string | null;
  minimum_payment: string | null;
  payment_due_date: string | null;
}

/** What can be wrong with a connection, besides other codes from Plaid. */
export const BankError = {
  /** The bank asks for a new sign-in. */
  SignIn: 'ITEM_LOGIN_REQUIRED',
  /** Plaid is still collecting the transactions, for some time after connecting. */
  NotReady: 'PRODUCT_NOT_READY',
  /** The access token can't be used, as on PPE after copying the data from production. */
  NoAccess: 'INVALID_ACCESS_TOKEN',
  /** Plaid can't be reached. */
  Unreachable: 'UNREACHABLE',
  /** A synced account isn't at the bank any more, or has a new id there. It isn't a code from Plaid. */
  AccountMissing: 'ACCOUNT_MISSING',
} as const;

/** A transaction at the bank. It isn't a part of the workbook's balances. */
export interface BankTransaction {
  id: string;
  /** The account in Min Fin. */
  account_id: string;
  posted_date: string;
  purchase_date: string | null;
  /** Below zero when it leaves the account. */
  amount: string;
  /** The bank's text. */
  description: string;
  merchant: string | null;
}

/** A sign-in at a bank. */
export interface BankConnection {
  id: string;
  /** Plaid's id of the bank. */
  institution_id: string;
  institution_name: string;
  /** When the last sync started. */
  synced_at: string | null;
  /** When Plaid last reached the bank, so the data isn't newer than that. */
  updated_at: string | null;
  /** One of `BankError`, or another code from Plaid. */
  error: string | null;
  accounts: BankAccount[];
}

export interface BankInfo {
  connections: BankConnection[];
  /** Those that aren't linked or skipped, newest first. */
  transactions: BankTransaction[];
}

/** What opens Plaid's window. */
export interface BankLink {
  /** Works for a short time, and only for the window. */
  token: string;
  /** Address of the script with the window. The preview has a made-up one. */
  script: string;
}

/** The page with Plaid's window. It's the only one that may load scripts from Plaid, and banks return to it. */
export const BANK_SIGN_IN_PATH = '/connections/sign-in';

/** How many days back the bank's transactions go. It's set when connecting, and can't be changed for that connection. */
export const BANK_HISTORY_DAYS = 90;

/** The time between two syncs of the same bank, in minutes. */
export const BANK_SYNC_MINUTES = 2;

/** What Plaid's window returns after signing in at a bank. */
export interface NewBankConnection {
  public_token: string;
  institution_id: string;
  institution_name: string;
}

export type BankAccountChoice = Pick<BankAccount, 'id' | 'account_id' | 'start_date'>;

interface WorldUpdate_ {
  profile: UserInfo;
  accounts: Account[];
  budgets: BudgetAccount[];
  cashFlows: CashFlow[];
  transactions: Transaction[];
  /** Always all of them. */
  workbooks: Workbook[];
  /** All users, only for an admin. */
  userList: UserInfo[];
  removedTrans: string[];
  removedFlows: CashFlowId[];
}

export type WorldUpdate = Partial<WorldUpdate_>;

export interface ExportedAccount {
  /** Number within the file. */
  id: number;
  name: string;
  type: AccountType;
}

export interface ExportedTransaction {
  date: string;
  type: TransactionType;
  description: string;
  amount: string;
  from: number;
  to: number;
  // left out when empty
  detail?: string;
  tag?: string;
  pending?: boolean;
  recurring?: boolean;
}

/** Content of an exported file. */
export interface ExportedWorkbook {
  accounts: ExportedAccount[];
  transactions: ExportedTransaction[];
}
