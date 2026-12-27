import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { describe, expect, it } from 'vitest';
import { DATE_FORMATS } from './dateFormats';

dayjs.extend(customParseFormat);

// the date field tries every format like this after each key
const parse = (text: string) =>
  DATE_FORMATS.map((format) => dayjs(text, format, true))
    .find((date) => date.isValid())
    ?.format('YYYY-MM-DD');

describe('DATE_FORMATS', () => {
  it.each([
    ['12/24/2026', '2026-12-24'],
    ['12/05/2026', '2026-12-05'],
    ['12/5/2026', '2026-12-05'],
    ['1/05/2026', '2026-01-05'],
    ['01/05/2026', '2026-01-05'],
    ['1/5/2026', '2026-01-05'],
    ['2/14/2026', '2026-02-14'],
    ['11/30/2025', '2025-11-30'],
    ['2026-12-24', '2026-12-24'],
    ['Dec 24, 2026', '2026-12-24'],
    ['Dec 5, 2026', '2026-12-05'],
  ])('takes %s over only when it is complete', (text, expected) => {
    for (let length = 1; length < text.length; length++) {
      expect(parse(text.slice(0, length)), text.slice(0, length)).toBeUndefined();
    }
    expect(parse(text)).toBe(expected);
  });

  it.each(['13/1/2026', '2/30/2026', '1/5', '1/5/26', '2026'])('does not take %s', (text) => {
    expect(parse(text)).toBeUndefined();
  });
});
