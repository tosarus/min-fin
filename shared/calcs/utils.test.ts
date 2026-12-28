import { describe, expect, it } from 'vitest';
import { dateOrderCompare, dateOrderPendingCompare } from './utils';

const item = (date: string, order: number, pending = false) => ({ date, order, pending });

describe('sorting of transactions', () => {
  const list = [item('2025-12-31', 9), item('2026-02-01', 1), item('2026-01-10', 2), item('2026-01-10', 5)];

  it('puts the latest date first, and the last added one of the same date', () => {
    expect([...list].sort(dateOrderCompare)).toEqual([list[1], list[3], list[2], list[0]]);
  });

  it('puts pending ones before all others', () => {
    const pending = item('2025-01-01', 1, true);
    expect([...list, pending].sort(dateOrderPendingCompare)[0]).toBe(pending);
  });
});
