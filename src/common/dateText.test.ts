import { describe, expect, it } from 'vitest';
import { formatDateText, getPartAt, getPartRange, parseDateText, stepDate } from './dateText';

describe('parseDateText', () => {
  it.each([
    ['12/24/2026', '2026-12-24'],
    ['12/24/26', '2026-12-24'],
    ['12/24', '2025-12-24'],
    ['12/24/', '2025-12-24'],
    ['1/5', '2025-01-05'],
    ['01/05/26', '2026-01-05'],
    ['1-5-26', '2026-01-05'],
    ['1.5.2026', '2026-01-05'],
    [' 2026-12-24 ', '2026-12-24'],
    ['2/29/28', '2028-02-29'],
  ])('reads %s', (text, expected) => {
    expect(parseDateText(text, '2025')).toBe(expected);
  });

  it.each([
    '',
    '12',
    '12/',
    '13/1/2026',
    '2/30/2026',
    '2/29/26',
    '0/5',
    '1/0',
    '1/5/2',
    '1/5/202',
    '1/5/20261',
    '2026-13-01',
    'abc',
  ])('does not take "%s"', (text) => {
    expect(parseDateText(text, '2025')).toBe('');
  });

  it('reads back what is shown', () => {
    expect(formatDateText('2026-01-05')).toBe('01/05/2026');
    expect(parseDateText('01/05/2026', '2025')).toBe('2026-01-05');
    expect(formatDateText('')).toBe('');
  });
});

describe('parts of the text', () => {
  it('finds the part at a position', () => {
    expect([0, 2, 3, 5, 6, 10].map((position) => getPartAt('12/24/2026', position))).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('finds the range of a part', () => {
    expect([-1, 0, 1, 2, 3].map((part) => getPartRange('1/24/2026', part))).toEqual([
      undefined,
      [0, 1],
      [2, 4],
      [5, 9],
      undefined,
    ]);
  });
});

describe('stepDate', () => {
  it.each([
    ['2026-12-31', 1, 1, '2027-01-01'],
    ['2026-03-01', 1, -1, '2026-02-28'],
    ['2026-01-31', 0, 1, '2026-02-28'],
    ['2026-12-24', 2, -1, '2025-12-24'],
  ])('changes %s', (date, part, step, expected) => {
    expect(stepDate(date, part, step)).toBe(expected);
  });
});
