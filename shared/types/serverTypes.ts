export interface AppInfo {
  /** Start of the commit that is running, 'dev' for a local start. */
  commit: string;
  /** The page of the commit on GitHub. */
  commitUrl?: string;
  /** Name of a test environment such as PPE, not set in production. */
  environment?: string;
  /** Only set in a test environment. */
  branch?: string;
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
}

export interface Workbook {
  id: string;
  name: string;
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

interface WorldUpdate_ {
  profile: UserInfo;
  accounts: Account[];
  budgets: BudgetAccount[];
  cashFlows: CashFlow[];
  transactions: Transaction[];
  workbooks: Workbook[];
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
