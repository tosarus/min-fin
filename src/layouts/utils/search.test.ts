import { describe, expect, it } from 'vitest';
import { Transaction } from '../../types';
import { searchItems } from './search';

const trans = (description: string, amount: string, more: Partial<Transaction> = {}) =>
  ({ description, amount, account_from: 'visa', account_to: 'food', ...more }) as Transaction;

const names: Record<string, string> = { visa: '[Blue Visa]', cash: '[Cash]', food: 'Groceries', fun: 'Entertainment' };

const items = [
  trans('Corner Grocery', '$12.50', { detail: 'Milk and bread' }),
  trans('Market', '$1,200.00', { account_from: 'cash', tag: 'family,party' }),
  trans('Cinema', '$112.00', { account_to: 'fun' }),
  trans('Snack 12', '$0.75', { account_to: 'fun' }),
];

const find = (query: string) =>
  searchItems(items, query, (tr) => [names[tr.account_from], names[tr.account_to]]).map((tr) => tr.description);

describe('searchItems', () => {
  it.each([
    ['description', 'corner', ['Corner Grocery']],
    ['details', 'BREAD', ['Corner Grocery']],
    ['tag', 'party', ['Market']],
    ['account', 'cash', ['Market']],
    ['category', 'entertain', ['Cinema', 'Snack 12']],
  ])('looks in the %s', (_, query, expected) => {
    expect(find(query)).toEqual(expected);
  });

  it('finds all words, each in any place', () => {
    expect(find('visa  milk')).toEqual(['Corner Grocery']);
    expect(find('cash milk')).toEqual([]);
  });

  it.each([
    ['12', ['Corner Grocery', 'Market', 'Snack 12']],
    ['12.5', ['Corner Grocery']],
    ['-$12.50', ['Corner Grocery']],
    ['1200', ['Market']],
    ['$1,200.00', ['Market']],
    ['.75', ['Snack 12']],
    ['112.', ['Cinema']],
    ['$', []],
  ])('compares %s with the amount', (query, expected) => {
    expect(find(query)).toEqual(expected);
  });

  it.each(['', '  '])('has everything without a word', (query) => {
    expect(find(query)).toHaveLength(4);
  });
});
