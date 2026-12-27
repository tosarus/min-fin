import { describe, expect, it, vi } from 'vitest';
import { AccountType, CashFlow, FlowDirection, TransactionType } from '../../types';
import { Contract } from './Contract';
import { applySuggestion, buildSuggestions } from './suggestions';

// avoids a loading cycle: the utils import parseTags from this folder
vi.mock('../utils', () => ({ positiveAmount: (amount: string) => amount.replace('-', '') }));

const { Expence, Income, Opening, Transfer } = TransactionType;
const { Banking, Credit } = AccountType;

const flow = (from: string, to: string, more: Partial<CashFlow> = {}) =>
  ({
    direction: FlowDirection.From,
    account_id: from,
    other_account_id: to,
    description: 'shop',
    type: Expence,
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
    type: Expence,
    amount: '$0.00',
    detail: '',
    tags: [],
    recurring: false,
  }) as unknown as Contract;

const suggest = (flows: CashFlow[], account: string, accountType?: AccountType) =>
  applySuggestion(contract(account), buildSuggestions(flows).get('shop')!, accountType);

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
