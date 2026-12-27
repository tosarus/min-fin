import { AccountType, CashFlow, dateOrderCompare, FlowDirection, TransactionType } from '../../types';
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

export const buildSuggestions = (cashFlows: CashFlow[]): Map<string, Suggestion> => {
  const suggestions = new Map<string, Suggestion>();
  for (const flow of [...cashFlows].sort(dateOrderCompare)) {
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

const suggestAccounts = ({ account }: Contract, { type, from, to }: Suggestion, accountType?: AccountType) => {
  if (type === TransactionType.Income) {
    return { account, otherAccount: from };
  }
  if (type === TransactionType.Expence || account === from) {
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
