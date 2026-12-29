import { describe, expect, it, vi } from 'vitest';
import { AccountType, CashFlow, dateOrderCompare, FlowDirection, TransactionType } from '../../types';
import { Contract } from './Contract';
import { applySuggestion, buildSuggestions, findNames, getOtherNames, getPopularNames } from './suggestions';

// avoids a loading cycle: the utils import parseTags from this folder
vi.mock('../utils', () => ({ positiveAmount: (amount: string) => amount.replace('-', '') }));

const { Expense, Income, Opening, Transfer } = TransactionType;
const { Banking, Credit } = AccountType;

const flow = (from: string, to: string, more: Partial<CashFlow> = {}) =>
  ({
    direction: FlowDirection.From,
    account_id: from,
    other_account_id: to,
    description: 'shop',
    type: Expense,
    date: '2026-12-01',
    order: 1,
    amount: '-$5.00',
    ...more,
  }) as CashFlow;

/** The other half of the same transaction. */
const opposite = ({ account_id, other_account_id, ...rest }: CashFlow) => ({
  ...rest,
  direction: FlowDirection.To,
  account_id: other_account_id,
  other_account_id: account_id,
});

const contract = (account: string) =>
  ({
    account,
    otherAccount: '',
    type: Expense,
    amount: '$0.00',
    detail: '',
    tags: [],
    recurring: false,
  }) as unknown as Contract;

const suggest = (flows: CashFlow[], account: string, accountType?: AccountType) =>
  applySuggestion(contract(account), buildSuggestions([...flows].sort(dateOrderCompare)).get('shop')!, accountType);

describe('getPopularNames', () => {
  const trans = (description: string, from: string, to: string, type = Expense) => flow(from, to, { description, type });
  const payment = trans('Card payment', 'checking', 'visa', Transfer);
  const list = [
    trans('Bakery', 'visa', 'food'),
    trans('Market', 'visa', 'food'),
    trans('Market', 'checking', 'food'),
    trans('Cinema', 'visa', 'fun'),
    trans('Cinema', 'visa', 'fun'),
    trans('Cinema', 'visa', 'fun'),
    payment,
    opposite(payment),
    opposite(trans('Salary', 'work', 'checking', Income)),
    trans('Start', 'opening', 'checking', Opening),
  ];

  it('sorts by use, then by the last use', () => {
    expect(getPopularNames(list, '', '')).toEqual(['Cinema', 'Market', 'Bakery', 'Card payment', 'Salary']);
  });

  it('counts only the latest ones, but keeps the older names', () => {
    const latest = [...Array(300).keys()].map((i) => trans(i % 3 ? 'Market' : 'Bakery', 'visa', 'food'));
    const older = Array(500).fill(trans('Closed shop', 'visa', 'food'));
    const others = Array(400).fill(trans('Rent', 'checking', 'home'));
    expect(getPopularNames([...others, ...latest, ...older], 'visa', '')).toEqual(['Market', 'Bakery', 'Closed shop']);
  });

  it('counts a transfer once', () => {
    expect(getPopularNames([payment, opposite(payment), ...list.slice(1, 3)], '', '')).toEqual(['Market', 'Card payment']);
    expect(getPopularNames([payment, opposite(payment)], 'visa', '')).toEqual(['Card payment']);
  });

  it('takes only transactions of the selected account and category', () => {
    expect(getPopularNames(list, 'checking', '')).toEqual(['Market', 'Card payment', 'Salary']);
    expect(getPopularNames(list, '', 'food')).toEqual(['Market', 'Bakery']);
    expect(getPopularNames(list, 'checking', 'food')).toEqual(['Market']);
    expect(getPopularNames(list, 'checking', 'fun')).toEqual([]);
  });
});

describe('getOtherNames', () => {
  const payment = flow('checking', 'visa', { type: Transfer, description: 'Payment' });
  const saving = flow('checking', 'savings', { type: Transfer, description: 'To savings' });
  const flows = [
    ...[payment, opposite(payment), saving, opposite(saving)],
    flow('checking', 'food', { description: 'Market' }),
    flow('visa', 'gifts', { description: 'Toy Store' }),
  ];
  const getNames = (account: string, accountType?: AccountType) => [
    ...new Set(getOtherNames(flows, buildSuggestions(flows), account, accountType)),
  ];

  it('starts with the names of the account, and leaves out transfers between other accounts for a card', () => {
    expect(getNames('visa', Credit)).toEqual(['Payment', 'Toy Store', 'Market']);
    expect(getNames('checking', Banking)).toEqual(['Payment', 'To savings', 'Market', 'Toy Store']);
  });

  it('has transfers between other accounts for a bank account', () => {
    expect(getNames('cash', Banking)).toEqual(['Payment', 'To savings', 'Market', 'Toy Store']);
  });

  it('has all names without an account', () => {
    expect(getNames('')).toEqual(['Payment', 'To savings', 'Market', 'Toy Store']);
  });
});

describe('findNames', () => {
  const names = ['Corner Grocery', 'Market', 'Corner Cafe'];

  it('keeps the order and ignores upper and lower case', () => {
    expect(findNames(names, [], 'corner')).toEqual(['Corner Grocery', 'Corner Cafe']);
    expect(findNames(names, [], 'ket ')).toEqual(['Market']);
    expect(findNames(names, [], '')).toEqual(names);
  });

  it('leaves out the name that is already typed', () => {
    expect(findNames(names, [], 'Market')).toEqual([]);
    expect(findNames(names, [], 'market')).toEqual(['Market']);
  });

  it('adds the names from other accounts after the own ones, only when something is typed', () => {
    const otherNames = ['Corner Bakery', 'Corner Cafe', 'Toy Store'];
    expect(findNames(names, otherNames, 'corner')).toEqual(['Corner Grocery', 'Corner Cafe', 'Corner Bakery']);
    expect(findNames(names, otherNames, 'toy')).toEqual(['Toy Store']);
    expect(findNames(names, otherNames, '')).toEqual(names);
    expect(findNames(names, otherNames, ' ')).toEqual(names);
  });

  it('shows only the first ones', () => {
    expect(findNames([...Array(20).keys()].map(String), [], '')).toHaveLength(7);
  });
});

describe('suggestions', () => {
  it('takes the category of the last transaction with the description', () => {
    const flows = [flow('visa', 'gifts'), flow('visa', 'food', { date: '2026-12-05' })];
    expect(suggest(flows, 'checking', Banking)).toEqual({ ...contract('checking'), otherAccount: 'food' });
  });

  it('takes the category of an income', () => {
    const income = opposite(flow('salary', 'checking', { type: Income, amount: '$5.00' }));
    expect(suggest([income], 'savings', Banking)).toMatchObject({
      type: Income,
      account: 'savings',
      otherAccount: 'salary',
    });
  });

  it('fills in the amount, details and tags of a recurring transaction only', () => {
    const more = { detail: 'monthly', tag: 'fun,family' };
    expect(suggest([flow('visa', 'tv', { ...more, recurring: true })], 'visa', Credit)).toMatchObject({
      amount: '$5.00',
      detail: 'monthly',
      tags: ['fun', 'family'],
      recurring: true,
    });
    expect(suggest([flow('visa', 'tv', more)], 'visa', Credit)).toEqual({ ...contract('visa'), otherAccount: 'tv' });
  });

  it('knows nothing about opening balances', () => {
    expect(buildSuggestions([flow('', 'checking', { type: Opening })]).size).toBe(0);
  });

  describe('of a transfer', () => {
    const payment = flow('checking', 'visa', { type: Transfer });

    // both halves of a transfer have the same date and order, so either can come first
    it.each([
      ['first half first', [payment, opposite(payment)]],
      ['second half first', [opposite(payment), payment]],
    ])('has the right direction, %s', (_, flows) => {
      const paid = { type: Transfer, account: 'checking', otherAccount: 'visa' };
      expect(suggest(flows, 'checking', Banking)).toMatchObject(paid);
      expect(suggest(flows, 'visa', Credit)).toMatchObject(paid);
      expect(suggest(flows, '')).toMatchObject(paid);
      // from another bank account, and to another card
      expect(suggest(flows, 'savings', Banking)).toMatchObject({ account: 'savings', otherAccount: 'visa' });
      expect(suggest(flows, 'mastercard', Credit)).toMatchObject({ account: 'checking', otherAccount: 'mastercard' });
    });
  });
});
