import dayjs from 'dayjs';
import { BANK_HISTORY_DAYS, Transaction } from '../../types';

export const getEarliestStart = (today: string) => dayjs(today).subtract(BANK_HISTORY_DAYS, 'day').format('YYYY-MM-DD');

/**
 * Proposes the day from when on an account is synced, so that nothing is missed since the last typed transaction,
 * and what is still settling is found too. An earlier day is safe, because what is typed already is only linked.
 */
export const proposeStart = (accountId: string, transactions: Transaction[], today: string) => {
  const own = transactions
    // those dated ahead say nothing about what was typed
    .filter(({ account_from, account_to, date }) => [account_from, account_to].includes(accountId) && date <= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const pending = own.find((trans) => trans.pending);
  const found = pending ?? own.at(-1);
  if (!found) {
    return { date: today, reason: 'Today, as there are no transactions yet' };
  }
  const earliest = getEarliestStart(today);
  return found.date < earliest
    ? { date: earliest, reason: 'As far back as possible' }
    : { date: found.date, reason: pending ? 'The oldest Pending transaction' : 'The last transaction' };
};
