import {
  Account,
  AccountType,
  BudgetAccount,
  getAssetAccountTypes,
  getBudgetAccountTypes,
  Transaction,
  TransactionType,
} from '../../types';

export function accountTypeName(type?: AccountType, plural?: boolean): string {
  switch (type) {
    case AccountType.Banking:
      return plural ? 'Bank Accounts' : 'Bank Account';
    case AccountType.Credit:
      return plural ? 'Credit Cards' : 'Credit Card';
    case AccountType.Expence:
      return plural ? 'Expense Categories' : 'Expense Category';
    case AccountType.Income:
      return plural ? 'Income Categories' : 'Income Category';
    case AccountType.Opening:
      return 'Beginning Balance';
    case AccountType.Removed:
      return 'Removed Accounts';
    default:
      return 'Unknown';
  }
}

/** Name of a type on a button, without the misspelling of the stored value. */
export function typeLabel(type: AccountType | TransactionType) {
  return type === AccountType.Expence ? 'Expense' : type.charAt(0).toUpperCase() + type.slice(1);
}

export function getDisplayName(account?: Account) {
  if (!account) {
    return '';
  }

  switch (account.type) {
    case AccountType.Banking:
    case AccountType.Credit:
      return '[' + account.name + ']';
    case AccountType.Opening:
      return '';
    case AccountType.Removed:
      return '(removed)';
    default:
      return account.name;
  }
}

export function sortAccounts(accounts: Account[], type: AccountType): Account[] {
  return accounts.filter((acc) => acc.type === type).sort((a, b) => a.name.localeCompare(b.name));
}

function getAccountIds(accounts: Account[], type: AccountType) {
  return sortAccounts(accounts, type).map((acc) => acc.id);
}

export function getAssetAccountIds(accounts: Account[]) {
  return Array.prototype.concat(...getAssetAccountTypes().map((type) => getAccountIds(accounts, type)));
}

export function getBudgetAccountIds(accounts: Account[]) {
  return Array.prototype.concat(...getBudgetAccountTypes().map((type) => getAccountIds(accounts, type)));
}

export function getOpeningAccountId(accounts: Account[]) {
  return getAccountIds(accounts, AccountType.Opening)[0];
}

export function transactionTypes() {
  return [TransactionType.Expence, TransactionType.Income, TransactionType.Transfer, TransactionType.Opening];
}

export function getAccountIdsByCategory(accounts: Account[], excludeId: string, type: TransactionType) {
  switch (type) {
    case TransactionType.Expence:
      return getAccountIds(accounts, AccountType.Expence);

    case TransactionType.Income:
      return getAccountIds(accounts, AccountType.Income);

    case TransactionType.Transfer:
      return getAssetAccountIds(accounts).filter((id) => id != excludeId);

    case TransactionType.Opening:
      return [];
  }
}

/** Tells if a transaction or budget refers to the account. Removing any other account deletes it for good. */
export function isAccountUsed(id: string, transactions: Transaction[], budgets: BudgetAccount[]) {
  return (
    transactions.some((trans) => trans.account_from === id || trans.account_to === id) ||
    budgets.some((budget) => budget.account_id === id)
  );
}

export interface RemovedAccount {
  account: Account;
  /** What it was, going by its transactions. A bank account and a credit card can't be told apart, so these have none. */
  type?: AccountType;
  transactionCount: number;
}

/** The removed accounts and categories that can be restored, by name. */
export function getRemovedAccounts(accounts: Account[], transactions: Transaction[], budgets: BudgetAccount[]) {
  return sortAccounts(accounts, AccountType.Removed)
    .filter(({ id }) => isAccountUsed(id, transactions, budgets))
    .map((account): RemovedAccount => {
      const { id } = account;
      const own = transactions.filter((trans) => trans.account_from === id || trans.account_to === id);
      let type: AccountType | undefined;
      if (own.some((trans) => trans.type === TransactionType.Income && trans.account_from === id)) {
        type = AccountType.Income;
      } else if (
        own.length === 0 ||
        own.some((trans) => trans.type === TransactionType.Expence && trans.account_to === id)
      ) {
        // without transactions it has budgets, and most of these are for spending
        type = AccountType.Expence;
      }
      return { account, type, transactionCount: own.length };
    });
}

export function getFlowAccountFilter(type: AccountType, accountId: string) {
  const isAsset = getAssetAccountTypes().includes(type);
  return isAsset
    ? (flow: { account_id: string; other_account_id: string }) => accountId === flow.account_id
    : (flow: { account_id: string; other_account_id: string }) => accountId === flow.other_account_id;
}

export function getAccountType(accounts: Account[], id: string) {
  const account = accounts.find((acc) => acc.id === id);
  return account?.type;
}
