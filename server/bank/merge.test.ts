import { describe, expect, it } from 'vitest';
import { NewBankTransaction } from './convert';
import { BankChanges, mergeTransactions, SavedBankTransaction } from './merge';

const START = '2026-12-10';
const ACCOUNT = 'bank-account';

const trans = (id: string, changes: Partial<NewBankTransaction> = {}): NewBankTransaction => ({
  plaid_transaction_id: id,
  posted_date: '2026-12-20',
  purchase_date: null,
  amount_cent: -500,
  description: 'SHOP',
  merchant: null,
  pending: false,
  ...changes,
});

const saved = (id: string, changes: Partial<SavedBankTransaction> = {}): SavedBankTransaction => ({
  ...trans(id),
  id: `our-${id}`,
  bank_account_id: ACCOUNT,
  decided: false,
  removed: false,
  ...changes,
});

const merge = (old: SavedBankTransaction[], changes: Partial<BankChanges>) => {
  const { added, changed, removed, deleted } = mergeTransactions(
    old,
    { transactions: [], removed: [], isFull: false, ...changes },
    START,
    ACCOUNT
  );
  return {
    added: added.map((item) => item.plaid_transaction_id),
    changed: changed.map((item) => `${item.id}=${item.plaid_transaction_id}`),
    removed,
    deleted,
  };
};

const NOTHING = { added: [], changed: [], removed: [], deleted: [] };
const earlier = { bank_account_id: null, decided: true };

describe('mergeTransactions', () => {
  it('adds new ones from the start date on, and every pending one', () => {
    const transactions = [
      trans('a'),
      trans('on the day', { posted_date: START }),
      trans('before', { posted_date: '2026-12-09' }),
      trans('pending', { posted_date: '2026-12-09', pending: true }),
    ];
    expect(merge([], { transactions })).toEqual({ ...NOTHING, added: ['a', 'on the day', 'pending'] });
  });

  it('takes the last one of those that come twice, and none that was removed again', () => {
    const transactions = [trans('a', { amount_cent: -1 }), trans('a', { amount_cent: -2 }), trans('b')];
    const { added } = mergeTransactions([], { transactions, removed: ['b'], isFull: false }, START, ACCOUNT);
    expect(added).toEqual([transactions[1]]);
  });

  describe('with a known id', () => {
    it('ignores a change that changes nothing', () => {
      expect(merge([saved('a')], { transactions: [trans('a')] })).toEqual(NOTHING);
    });

    it.each([
      { amount_cent: -600 },
      { description: 'SHOP 2' },
      { posted_date: '2026-12-21' },
      { purchase_date: '2026-12-19' },
      { merchant: 'Shop' },
    ])('updates it with %j', (change) => {
      expect(merge([saved('a')], { transactions: [trans('a', change)] }).changed).toEqual(['our-a=a']);
    });

    it('drops one that the bank moved before the start, unless it is decided', () => {
      const transactions = [trans('a', { posted_date: '2026-12-01' })];
      expect(merge([saved('a')], { transactions })).toEqual({ ...NOTHING, deleted: ['our-a'] });
      expect(merge([saved('a', { decided: true })], { transactions }).changed).toEqual(['our-a=a']);
    });

    it('brings back one that was removed', () => {
      const old = saved('a', { decided: true, removed: true });
      expect(merge([old], { transactions: [trans('a')] }).changed).toEqual(['our-a=a']);
    });
  });

  describe('removed by the bank', () => {
    it('is deleted, or kept and marked when it is decided', () => {
      const old = [saved('a'), saved('b', { decided: true }), saved('c')];
      expect(merge(old, { removed: ['a', 'b', 'unknown'] })).toEqual({
        ...NOTHING,
        removed: ['our-b'],
        deleted: ['our-a'],
      });
    });

    it('is replaced when a pending one posts, also with the same amount and text', () => {
      const old = [saved('p', { pending: true })];
      expect(merge(old, { transactions: [trans('a')], removed: ['p'] })).toEqual({
        ...NOTHING,
        added: ['a'],
        deleted: ['our-p'],
      });
    });

    it('keeps the decision when it comes back under a new id', () => {
      const old = [saved('a', { decided: true })];
      expect(merge(old, { transactions: [trans('b')], removed: ['a'] })).toEqual({ ...NOTHING, changed: ['our-a=b'] });
      const removed = [saved('a', { decided: true, removed: true })];
      expect(merge(removed, { transactions: [trans('b')] })).toEqual({ ...NOTHING, changed: ['our-a=b'] });
    });
  });

  describe('two equal purchases on one day', () => {
    it('stay two', () => {
      expect(merge([saved('a')], { transactions: [trans('b')] }).added).toEqual(['b']);
      expect(merge([], { transactions: [trans('a'), trans('b')] }).added).toEqual(['a', 'b']);
    });

    it('are paired one to one', () => {
      const old = [saved('a', earlier), saved('b', earlier)];
      const transactions = [trans('c'), trans('d'), trans('e')];
      expect(merge(old, { transactions, isFull: true })).toEqual({
        ...NOTHING,
        added: ['e'],
        changed: ['our-a=c', 'our-b=d'],
      });
    });

    it('keep the decision when only one of them comes back', () => {
      const old = [saved('a'), saved('b', { decided: true })];
      expect(merge(old, { transactions: [trans('c')], removed: ['a', 'b'] })).toEqual({
        ...NOTHING,
        changed: ['our-b=c'],
        deleted: ['our-a'],
      });
    });
  });

  describe('after connecting again', () => {
    it.each([{ posted_date: '2026-12-21' }, { amount_cent: -501 }, { description: 'SHOP 2' }])(
      'adds one with another %j, and marks the old one',
      (change) => {
        expect(
          merge([saved('a', earlier)], {
            transactions: [trans('b', change), trans('c', { posted_date: START })],
            isFull: true,
          })
        ).toEqual({
          ...NOTHING,
          added: ['b', 'c'],
          removed: ['our-a'],
        });
      }
    );

    it('finds one from before the new start', () => {
      const date = { posted_date: '2026-12-01' };
      const old = [saved('a', { ...earlier, ...date })];
      expect(merge(old, { transactions: [trans('b', date)], isFull: true })).toEqual({ ...NOTHING, changed: ['our-a=b'] });
    });
  });

  describe('when everything is read', () => {
    it('misses only what is in the days that were sent', () => {
      const old = [
        saved('a', { decided: true }),
        saved('b'),
        saved('old', { decided: true, posted_date: '2026-06-01' }),
        saved('old and open', { posted_date: '2026-06-01' }),
        saved('p', { pending: true }),
      ];
      const transactions = [trans('c', { posted_date: '2026-12-15', amount_cent: -1 })];
      expect(merge(old, { transactions, isFull: true })).toEqual({
        added: ['c'],
        changed: [],
        removed: ['our-a'],
        deleted: ['our-b', 'our-p'],
      });
    });

    it('misses nothing when the bank has no transactions, except for pending ones', () => {
      expect(merge([saved('a'), saved('p', { pending: true })], { isFull: true })).toEqual({
        ...NOTHING,
        deleted: ['our-p'],
      });
    });

    it('marks nothing twice', () => {
      const old = [saved('a', { decided: true, removed: true })];
      expect(merge(old, { transactions: [trans('b', { amount_cent: -1 })], isFull: true }).removed).toEqual([]);
    });
  });
});
