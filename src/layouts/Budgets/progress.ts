import currency from 'currency.js';

export type BudgetStatus = 'good' | 'warning' | 'bad';

export interface BudgetProgressInfo {
  /** Filled part of the bar, in percent. */
  completed: number;
  status: BudgetStatus;
}

/**
 * Compares what was earned or spent with the budget.
 * During the month (`fraction` is the part of it that has passed) it warns when income is behind or spending is ahead.
 * Before the month starts, any income is early and any spending is ahead.
 */
export function getBudgetProgress(
  amount: string,
  budgeted: string,
  isIncome: boolean,
  fraction: number,
  isFuture = false
): BudgetProgressInfo {
  const actual = currency(amount).value;
  const planned = currency(budgeted).value;
  const part = planned > 0 ? actual / planned : actual > 0 ? 1 : 0;
  const completed = Math.max(0, Math.min(part, 1)) * 100;
  const passed = fraction * 100;

  if (isFuture) {
    return { completed, status: isIncome || actual <= 0 ? 'good' : 'bad' };
  }
  if (isIncome) {
    const isBehind = passed > 0 ? completed < passed : actual < planned;
    return { completed, status: !isBehind ? 'good' : passed > 0 ? 'warning' : 'bad' };
  }
  return { completed, status: actual > planned ? 'bad' : passed > 0 && completed > passed ? 'warning' : 'good' };
}
