import { describe, expect, it } from 'vitest';
import { Transaction } from '../../types';
import { proposeStart } from './startDate';

const TODAY = '2026-12-31';
const trans = (date: string, pending = false, account_from = 'acc', account_to = 'food') =>
  ({ date, pending, account_from, account_to }) as Transaction;

describe('proposeStart', () => {
  it.each([
    ['the last one', [trans('2026-12-20'), trans('2026-12-27'), trans('2026-12-01')], '2026-12-27'],
    ['the oldest pending one', [trans('2026-12-27'), trans('2026-12-24', true), trans('2026-12-18', true)], '2026-12-18'],
    ['a transfer to the account', [trans('2026-12-20'), trans('2026-12-22', false, 'other', 'acc')], '2026-12-22'],
    ['nothing dated ahead', [trans('2026-12-20'), trans('2027-01-05'), trans('2027-01-02', true)], '2026-12-20'],
    ['nothing of other accounts', [trans('2026-12-20'), trans('2026-12-29', true, 'other')], '2026-12-20'],
    ['at most 90 days', [trans('2026-03-01')], '2026-10-02'],
    ['today without any', [], TODAY],
  ])('takes %s', (_, transactions, expected) => {
    expect(proposeStart('acc', transactions, TODAY).date).toBe(expected);
  });
});
