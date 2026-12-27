import { describe, expect, it } from 'vitest';
import { getBudgetProgress } from './progress';

describe('getBudgetProgress', () => {
  const income = (amount: string, budgeted: string, fraction = 0) => getBudgetProgress(amount, budgeted, true, fraction);
  const spending = (amount: string, budgeted: string, fraction = 0) => getBudgetProgress(amount, budgeted, false, fraction);

  it('compares spending with the part of the month that has passed', () => {
    expect(spending('$50.00', '$100.00', 0.7)).toEqual({ completed: 50, status: 'good' });
    expect(spending('$80.00', '$100.00', 0.7)).toEqual({ completed: 80, status: 'warning' });
    expect(spending('$100.00', '$100.00', 0.7)).toEqual({ completed: 100, status: 'warning' });
    expect(spending('$1,100.00', '$1,000.00', 0.7)).toEqual({ completed: 100, status: 'bad' });
  });

  it('compares income with the part of the month that has passed', () => {
    expect(income('$50.00', '$100.00', 0.7).status).toBe('warning');
    expect(income('$80.00', '$100.00', 0.7).status).toBe('good');
    expect(income('$120.00', '$100.00', 0.7)).toEqual({ completed: 100, status: 'good' });
  });

  it('compares the total in past months', () => {
    expect(spending('$100.00', '$100.00').status).toBe('good');
    expect(spending('$100.01', '$100.00').status).toBe('bad');
    expect(income('$99.99', '$100.00').status).toBe('bad');
    expect(income('$100.00', '$100.00').status).toBe('good');
  });

  it('counts all spending as ahead and no income as missing before the month starts', () => {
    const future = (amount: string, isIncome: boolean) => getBudgetProgress(amount, '$100.00', isIncome, 0, true);
    expect(future('$0.00', true)).toEqual({ completed: 0, status: 'good' });
    expect(future('$50.00', true)).toEqual({ completed: 50, status: 'good' });
    expect(future('$0.00', false)).toEqual({ completed: 0, status: 'good' });
    expect(future('$20.00', false)).toEqual({ completed: 20, status: 'bad' });
    expect(future('-$20.00', false)).toEqual({ completed: 0, status: 'good' });
  });

  it('shows an empty bar when more was returned than spent', () => {
    expect(spending('-$20.00', '$100.00', 0.7)).toEqual({ completed: 0, status: 'good' });
  });

  it('works with an empty budget', () => {
    expect(spending('$0.00', '$0.00')).toEqual({ completed: 0, status: 'good' });
    expect(spending('$5.00', '$0.00')).toEqual({ completed: 100, status: 'bad' });
  });
});
