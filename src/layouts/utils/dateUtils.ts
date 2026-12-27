import dayjs from 'dayjs';
import isBetween from 'dayjs/plugin/isBetween';

dayjs.extend(isBetween);

export function withinMonthFilter(month: string) {
  const from = dayjs(month);
  const to = from.add(1, 'month');
  return ({ date }: { date: string }) => dayjs(date).isBetween(from, to, 'day', '[)');
}

export function sameYearFilter() {
  const y = dayjs();
  return ({ date }: { date: string }) => dayjs(date).isSame(y, 'year');
}

export function sameMonthFilter(month?: string) {
  const m = dayjs(month);
  return (v: { month: string }) => m.isSame(v.month, 'month');
}

/** The first day of the month in an address, which can be edited to anything. */
export function parseMonth(text?: string) {
  const [month] = text?.match(/^\d{4}-(0[1-9]|1[0-2])(?=-\d\d$|$)/) ?? [];
  return month && `${month}-01`;
}

export function getPreviousMonth(month: string) {
  return dayjs(month).subtract(1, 'month').startOf('month').format('YYYY-MM-DD');
}

export function getNextMonth(month: string) {
  const now = dayjs().startOf('month');
  if (now.isBefore(month, 'month')) {
    return '';
  }
  return dayjs(month).add(1, 'month').startOf('month').format('YYYY-MM-DD');
}

export function getCurrentMonth() {
  return dayjs().startOf('month').format('YYYY-MM-DD');
}

export function fractionOfMonth(month: string) {
  const now = dayjs();
  if (now.isSame(month, 'month')) {
    return now.date() / dayjs(month).endOf('month').date();
  } else {
    return 0;
  }
}

export function isFutureMonth(month: string) {
  return dayjs(month).isAfter(dayjs(), 'month');
}

export function formatMonth(month?: string) {
  return dayjs(month).format('MMMM, YYYY');
}

export function formatShortMonth(month: string) {
  return dayjs(month).format('MMM, YY');
}

export function formatDate(date?: string) {
  return dayjs(date).format('YYYY-MM-DD');
}

export function formatShortDate(date?: string) {
  const dd = dayjs(date);
  return dd.isAfter(dayjs().subtract(1, 'year')) ? dd.format('MMM D') : dd.format('MMM D (YYYY)');
}

export function calculateMonthRange(count: number, month?: string) {
  return [...Array(count).keys()].map((i) =>
    dayjs(month)
      .startOf('month')
      .subtract(count - i - 1, 'month')
      .format('YYYY-MM-DD')
  );
}
