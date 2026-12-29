import dayjs from 'dayjs';

const UNITS = ['month', 'day', 'year'] as const;

export const formatDateText = (date: string): string => (date ? dayjs(date).format('MM/DD/YYYY') : '');

/**
 * Reads a typed date like 12/24/2026, 12/24/26 or 12/24, which gets the given year. Also takes a pasted 2026-12-24.
 * Returns YYYY-MM-DD text, or an empty one if it isn't a date.
 */
export const parseDateText = (text: string, defaultYear: string): string => {
  const typed = text.trim();
  const [, month, day, year = defaultYear] = typed.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2})?)?$/) ?? [];
  const date = month ? `${year.padStart(4, '20')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : typed;
  // dates like February 30 would become the next month
  return /^\d{4}-\d\d-\d\d$/.test(date) && dayjs(date).format('YYYY-MM-DD') === date ? date : '';
};

/** Which part of the text the position is in: 0 for the month, 1 for the day, 2 for the year. */
export const getPartAt = (text: string, position: number): number => text.slice(0, position).split('/').length - 1;

/** Start and end of the part, or undefined if the text doesn't have it. */
export const getPartRange = (text: string, part: number): [number, number] | undefined => {
  const parts = text.split('/');
  if (part < 0 || part >= parts.length) {
    return undefined;
  }
  const start = parts.slice(0, part).reduce((sum, { length }) => sum + length + 1, 0);
  return [start, start + parts[part].length];
};

/** Adds to the month, the day or the year. The other parts follow, so the day after 12/31 is 1/1 of the next year. */
export const stepDate = (date: string, part: number, step: number): string =>
  dayjs(date).add(step, UNITS[part]).format('YYYY-MM-DD');
