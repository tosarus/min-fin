import { strToCents, valueToAmount } from '@shared/calcs';
import { PlaidAccount, PlaidStatement, PlaidTransaction } from './plaid';

// Plaid's values as they are saved: whole cents with the sign as in Min Fin

const toCents = (value: number | null) => (value === null ? null : strToCents(valueToAmount(value)));

/** Turns the sign around, because at Plaid a debt and what leaves the account are above zero. */
const negate = (cents: number | null) => cents && -cents;

/** Other currencies can't be compared, and investments and loans have no transactions like these. */
export const isSupported = ({ type, balances }: PlaidAccount) =>
  ['depository', 'credit'].includes(type) && balances.iso_currency_code === 'USD';

export const toBankAccount = ({ account_id, name, mask, type, balances }: PlaidAccount) => {
  const isCard = type === 'credit';
  const balance = toCents(balances.current);
  return {
    plaid_account_id: account_id,
    name,
    mask,
    balance_cent: isCard ? negate(balance) : balance,
    credit_limit_cent: isCard ? toCents(balances.limit) : null,
  };
};

export type NewBankAccount = ReturnType<typeof toBankAccount>;

export const toStatement = (statement?: PlaidStatement) => ({
  statement_date: statement?.last_statement_issue_date ?? null,
  statement_balance_cent: negate(toCents(statement?.last_statement_balance ?? null)),
  minimum_payment_cent: toCents(statement?.minimum_payment_amount ?? null),
  payment_due_date: statement?.next_payment_due_date ?? null,
});

export type BankStatement = ReturnType<typeof toStatement>;

export const toBankTransaction = (trans: PlaidTransaction) => ({
  plaid_transaction_id: trans.transaction_id,
  posted_date: trans.date,
  purchase_date: trans.authorized_date,
  amount_cent: negate(toCents(trans.amount)) ?? 0,
  description: trans.original_description || trans.name,
  merchant: trans.merchant_name,
  pending: trans.pending,
});

export type NewBankTransaction = ReturnType<typeof toBankTransaction>;
