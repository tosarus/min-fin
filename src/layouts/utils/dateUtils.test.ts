import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatShortDate, isFutureMonth, parseMonth } from './dateUtils';

describe('parseMonth', () => {
  it.each(['2026-10-01', '2026-10-15', '2026-10'])('reads %s', (text) => {
    expect(parseMonth(text)).toBe('2026-10-01');
  });

  it.each([undefined, '', 'abc', '2026', '2026-13-01', '2026-00', '2026-10-01x', 'abc1'])('refuses %s', (text) => {
    expect(parseMonth(text)).toBeUndefined();
  });
});

describe('isFutureMonth', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is true only for months that have not started', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T23:00:00'));
    expect(['2025-12-01', '2026-11-01', '2026-12-01', '2027-01-01'].map(isFutureMonth)).toEqual([false, false, false, true]);
  });
});

describe('formatShortDate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-03T12:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('omits the year for dates within the last year', () => {
    expect(formatShortDate('2026-06-15')).toBe('Jun 15');
  });

  it('includes the year for dates more than a year ago', () => {
    expect(formatShortDate('2025-05-15')).toBe('May 15 (2025)');
  });

  it('moves the cutoff as time advances (regression: stale module-level yearAgo)', () => {
    expect(formatShortDate('2025-08-15')).toBe('Aug 15');
    // same "tab", 18 months later — the cutoff must move with the clock
    vi.setSystemTime(new Date('2027-01-01T12:00:00'));
    expect(formatShortDate('2025-08-15')).toBe('Aug 15 (2025)');
  });
});
