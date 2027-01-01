import { describe, expect, it } from 'vitest';
import { BankAccount, BankConnection, BankError } from '../../types';
import { describeEmpty, describeError, describeSync, isSyncDue } from './syncStatus';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const connection = (changes: Partial<BankConnection>) =>
  ({ synced_at: null, updated_at: null, error: null, ...changes }) as BankConnection;

describe('isSyncDue', () => {
  it.each([
    ['before the first sync', null, true],
    ['not at once', '2026-12-22T12:00:00Z', false],
    ['not when the clock here is a little behind', '2026-12-22T12:00:20Z', false],
    ['not after less than 2 minutes', '2026-12-22T11:58:01Z', false],
    ['after 2 minutes', '2026-12-22T11:58:00Z', true],
    ['when the clock here is wrong', '2026-12-23T12:00:00Z', true],
  ])('%s', (_, synced_at, expected) => {
    expect(isSyncDue(connection({ synced_at }), NOW)).toBe(expected);
  });
});

describe('describeSync', () => {
  const synced_at = '2026-12-22T11:55:00Z';
  const updated_at = '2026-12-22T03:00:00Z';

  it.each([
    ['nothing yet', {}, 'Not synced yet'],
    ['the age of the data', { synced_at, updated_at }, 'Synced 5 minutes ago · bank data from 9 hours ago'],
    ['no age that is unknown', { synced_at }, 'Synced 5 minutes ago'],
    ['no time ahead', { synced_at: '2026-12-22T12:00:20Z' }, 'Synced a few seconds ago'],
    ['a failure', { synced_at, error: BankError.SignIn }, 'Tried to sync 5 minutes ago'],
    ['a missing account as synced', { synced_at, error: BankError.AccountMissing }, 'Synced 5 minutes ago'],
  ])('tells %s', (_, changes, expected) => {
    expect(describeSync(connection(changes), NOW)).toBe(expected);
  });
});

describe('an account that the bank does not show any more', () => {
  const account = (name: string, changes: Partial<BankAccount> = {}) =>
    ({
      name,
      mask: '0000',
      account_id: name,
      start_date: '2026-12-10',
      is_read: true,
      balance: '$1.00',
      ...changes,
    }) as BankAccount;
  const error = BankError.AccountMissing;

  it('is named', () => {
    const accounts = [
      account('Old', { balance: null }),
      account('Card'),
      account('New', { account_id: null, balance: null }),
    ];
    expect(describeError(connection({ accounts, error }))?.text).toContain("doesn't show Old ··0000 any more");
  });

  it('is described in general when it is not known which one', () => {
    expect(describeError(connection({ accounts: [account('Card')], error }))?.text).toContain('one of the synced accounts');
  });
});

describe('describeEmpty', () => {
  const synced_at = '2026-12-22T11:55:00Z';
  const read = { start_date: '2026-12-10', is_read: true, account_id: 'acc', balance: '$1.00' };

  it.each([
    ['before the first sync', {}, { is_read: false }, 'Sync to see what was posted since Dec 10'],
    ['after a sync that worked', { synced_at }, {}, 'Nothing posted since Dec 10'],
    ['when another account is missing', { synced_at, error: BankError.AccountMissing }, {}, 'Nothing posted since Dec 10'],
    [
      'when this one is missing',
      { synced_at, error: BankError.AccountMissing },
      { balance: null },
      'Nothing from the bank yet',
    ],
    ['after a sync that failed', { synced_at, error: BankError.SignIn }, {}, 'Nothing from the bank yet'],
    ['when it was chosen after the sync', { synced_at }, { is_read: false }, 'Nothing from the bank yet'],
    ['while Plaid collects', { synced_at, error: BankError.NotReady }, { is_read: false }, 'The bank is still being read'],
  ])('%s', (_, status, account, expected) => {
    expect(describeEmpty(connection(status), { ...read, ...account } as BankAccount)).toMatch(expected);
  });
});
