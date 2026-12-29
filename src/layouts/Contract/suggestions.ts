import { AccountType, CashFlow, FlowDirection, TransactionType } from '../../types';
import { positiveAmount } from '../utils';
import { Contract, parseTags } from './Contract';

/** What is known about a description from the last transaction that has it. */
export interface Suggestion {
  type: TransactionType;
  from: string;
  to: string;
  /** Only suggested for a recurring transaction. */
  recurring?: Pick<Contract, 'amount' | 'detail' | 'tags'>;
}

/** Expects the latest cash flows first. */
export const buildSuggestions = (latestFlows: CashFlow[]): Map<string, Suggestion> => {
  const suggestions = new Map<string, Suggestion>();
  for (const flow of latestFlows) {
    if (flow.type === TransactionType.Opening || suggestions.has(flow.description)) {
      continue;
    }
    const isFrom = flow.direction === FlowDirection.From;
    suggestions.set(flow.description, {
      type: flow.type,
      from: isFrom ? flow.account_id : flow.other_account_id,
      to: isFrom ? flow.other_account_id : flow.account_id,
      recurring: flow.recurring
        ? { amount: positiveAmount(flow.amount), detail: flow.detail ?? '', tags: parseTags(flow.tag) }
        : undefined,
    });
  }
  return suggestions;
};

/** As many as fit in the list without scrolling. */
const MAX_NAMES = 7;
/** Shows what is popular now, not years ago. */
const COUNTED_FLOWS = 300;

/**
 * Descriptions of the transactions between the given accounts and categories. The ones used most in the latest
 * transactions come first, then the older ones. Expects the latest cash flows first.
 * An empty id is one that isn't selected yet, and doesn't limit the transactions.
 */
export const getPopularNames = (latestFlows: CashFlow[], ...accountIds: string[]): string[] => {
  const selected = accountIds.filter(Boolean);
  const counts = new Map<string, number>();
  let matching = 0;
  for (const { account_id, other_account_id, description, direction, type } of latestFlows) {
    // a transfer has a cash flow in both accounts
    const isRepeated = type === TransactionType.Transfer && direction === FlowDirection.To;
    if (type === TransactionType.Opening || isRepeated) {
      continue;
    }
    if (selected.every((id) => id === account_id || id === other_account_id)) {
      const use = ++matching > COUNTED_FLOWS ? 0 : 1;
      counts.set(description, (counts.get(description) ?? 0) + use);
    }
  }
  // names that were used equally often stay in the order of their last use
  return [...counts].sort(([, a], [, b]) => b - a).map(([name]) => name);
};

/**
 * Descriptions to find by typing: the ones of the account, then the ones of other accounts. For a card, transfers
 * between other accounts are left out, because they would replace the account.
 */
export const getOtherNames = (
  latestFlows: CashFlow[],
  suggestions: Map<string, Suggestion>,
  account: string,
  accountType?: AccountType
): string[] => {
  const keepsAccount = (name: string) => {
    const suggestion = suggestions.get(name);
    return suggestion?.type !== TransactionType.Transfer || [suggestion.from, suggestion.to].includes(account);
  };
  const allNames = getPopularNames(latestFlows);
  return [
    ...getPopularNames(latestFlows, account),
    ...(accountType === AccountType.Credit ? allNames.filter(keepsAccount) : allNames),
  ];
};

/**
 * The first names that contain the typed text, without the one that is already typed.
 * The other names come after the first ones, and only when something is typed.
 */
export const findNames = (names: string[], otherNames: string[], text: string): string[] => {
  const typed = text.trim().toLowerCase();
  const searched = typed ? [...new Set([...names, ...otherNames])] : names;
  return searched.filter((name) => name !== text && name.toLowerCase().includes(typed)).slice(0, MAX_NAMES);
};

const suggestAccounts = ({ account }: Contract, { type, from, to }: Suggestion, accountType?: AccountType) => {
  if (type === TransactionType.Income) {
    return { account, otherAccount: from };
  }
  if (type === TransactionType.Expense || account === from) {
    return { account, otherAccount: to };
  }
  // a transfer that is entered from its other side, or that pays a card
  if (!account || account === to) {
    return { account: from, otherAccount: to };
  }
  return accountType === AccountType.Banking ? { account, otherAccount: to } : { account: from, otherAccount: account };
};

/** Fills in the category and the type, and for recurring transactions also the amount, the details and the tags. */
export const applySuggestion = (contract: Contract, suggestion: Suggestion, accountType?: AccountType): Contract => ({
  ...contract,
  ...(suggestion.recurring && { ...suggestion.recurring, recurring: true }),
  ...suggestAccounts(contract, suggestion, accountType),
  type: suggestion.type,
});
