import dayjs from 'dayjs';
import { centsToStr } from '@shared/calcs';
import { Account, AccountType, BudgetAccount, Transaction, TransactionType, UserInfo } from '@shared/types';

// Everything here is made up. It's the same on every start, apart from the dates, which end today.

export interface PreviewWorkbook {
  id: string;
  name: string;
  /** Emails of the owner and of the people it's shared with. */
  owner: string;
  sharedWith: string[];
}

export interface PreviewData {
  users: UserInfo[];
  workbooks: PreviewWorkbook[];
  accounts: Account[];
  budgets: BudgetAccount[];
  transactions: Transaction[];
}

export const OWNER = 'alex@example.com';
// a drawn face in place of a Google picture
const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path fill="#9fc6e8" d="M0 0h96v96H0z"/><circle cx="48" cy="38" r="18" fill="#f3cfa9"/><path fill="#2f5d7c" d="M12 96a36 34 0 0 1 72 0z"/></svg>'
)}`;
export const OTHER_USER = 'kim@example.com';
export const NEW_USER = 'sam@example.com';

const MONTHS = 14;

const WORKBOOK = 'Household';
const ACCOUNTS: [AccountType, string[]][] = [
  [AccountType.Banking, ['Checking', 'Savings', 'Cash']],
  [AccountType.Credit, ['Blue Visa', 'Travel Rewards Mastercard']],
  [AccountType.Income, ['Salary', 'Interest', 'Side Projects']],
  [
    AccountType.Expense,
    [
      'Groceries',
      'Restaurants',
      'Rent',
      'Utilities',
      'Internet & Phone',
      'Car & Gas',
      'Health & Fitness',
      'Household Supplies and Repairs',
      'Entertainment',
      'Gifts',
      'Travel',
    ],
  ],
  [AccountType.Opening, ['Starting Balances (hidden)']],
];

/** Planned for a month, in dollars. Gifts and Interest have no plan, so they show up as unplanned. */
const BUDGETS: Record<string, number> = {
  Salary: 6400,
  'Side Projects': 500,
  Groceries: 700,
  Restaurants: 250,
  Rent: 1850,
  Utilities: 180,
  'Internet & Phone': 115,
  'Car & Gas': 220,
  'Health & Fitness': 90,
  'Household Supplies and Repairs': 150,
  Entertainment: 80,
  Travel: 300,
};

type Entry = {
  day: number;
  description: string;
  from: string;
  to: string;
  cents: number;
  type?: TransactionType;
  detail?: string;
  tag?: string;
  recurring?: boolean;
  pending?: boolean;
};

// a fixed sequence instead of Math.random(), so that two screenshots show the same amounts
const createRandom = (seed: number) => {
  let state = seed;
  return (min: number, max: number) => {
    state = (state * 48271) % 2147483647;
    return min + (state % (max - min + 1));
  };
};

const listMonthEntries = (index: number, random: ReturnType<typeof createRandom>): Entry[] => {
  const { Income: income, Transfer: transfer } = TransactionType;
  const entries: Entry[] = [
    { day: 1, description: 'Northside Apartments', from: 'Checking', to: 'Rent', cents: 185000, recurring: true },
    { day: 1, description: 'Paycheck', from: 'Salary', to: 'Checking', cents: 320000, type: income, recurring: true },
    { day: 15, description: 'Paycheck', from: 'Salary', to: 'Checking', cents: 320000, type: income, recurring: true },
    { day: 3, description: 'To savings', from: 'Checking', to: 'Savings', cents: 150000, type: transfer, recurring: true },
    { day: 5, description: 'City Power & Water', from: 'Checking', to: 'Utilities', cents: random(12000, 21000) },
    { day: 8, description: 'FiberNet', from: 'Blue Visa', to: 'Internet & Phone', cents: 6500, recurring: true },
    { day: 9, description: 'Mobile plan', from: 'Blue Visa', to: 'Internet & Phone', cents: 4500, recurring: true },
    { day: 12, description: 'Riverside Gym', from: 'Blue Visa', to: 'Health & Fitness', cents: 4999, recurring: true },
    { day: 14, description: 'StreamBox', from: 'Blue Visa', to: 'Entertainment', cents: 1599, recurring: true },
    { day: 20, description: 'Cash withdrawal', from: 'Checking', to: 'Cash', cents: 14000, type: transfer },
    { day: 25, description: 'Visa payment', from: 'Checking', to: 'Blue Visa', cents: 95000, type: transfer },
    { day: 28, description: 'Savings interest', from: 'Interest', to: 'Savings', cents: random(900, 1900), type: income },
  ];
  [2, 6, 10, 13, 17, 21, 24, 27].forEach((day, i) => {
    const description = ['Green Basket Market', 'Corner Grocery', 'Farmers market'][i % 3];
    entries.push({
      day,
      description,
      from: i % 3 === 2 ? 'Cash' : 'Blue Visa',
      to: 'Groceries',
      cents: random(1800, 11500),
    });
  });
  [4, 7, 11, 16, 19, 23].forEach((day, i) => {
    const description = ['Noodle House', 'Café Émile', 'Taco Corner'][i % 3];
    const detail = i === 1 ? 'Lunch with Kim, split the bill: ($64.50 + 12) / 2' : undefined;
    entries.push({ day, description, from: 'Blue Visa', to: 'Restaurants', cents: random(1200, 6800), detail });
  });
  [5, 18].forEach((day) => {
    entries.push({ day, description: 'Fuel Stop', from: 'Blue Visa', to: 'Car & Gas', cents: random(3500, 6200) });
  });
  entries.push({
    day: 22,
    description: 'Hardware & Garden Center on Main Street',
    from: 'Blue Visa',
    to: 'Household Supplies and Repairs',
    cents: random(2500, 19000),
    detail: 'Light bulbs, paint and a new shower head for the upstairs bathroom',
  });
  if (index % 2 === 1) {
    const cents = random(20000, 65000);
    entries.push({ day: 13, description: 'Website for Bakery', from: 'Side Projects', to: 'Checking', cents, type: income });
  }
  if (index % 3 === 1) {
    const from = 'Travel Rewards Mastercard';
    const tag = 'summer trip,family';
    const detail = 'Two tickets, window seats';
    entries.push(
      { day: 6, description: 'Skyline Airlines', from, to: 'Travel', cents: random(24000, 52000), tag, detail },
      { day: 9, description: 'Harbor Hotel', from, to: 'Travel', cents: random(18000, 41000), tag: 'summer trip' },
      { day: 10, description: 'Seaside Grill', from, to: 'Restaurants', cents: random(3800, 9000), tag: 'summer trip' },
      { day: 21, description: 'Mastercard payment', from: 'Checking', to: from, cents: 60000, type: transfer },
      { day: 11, description: 'Toy Store', from: 'Blue Visa', to: 'Gifts', cents: random(2000, 7500), tag: 'family' }
    );
  }
  return entries;
};

/** `today` is a date like 2026-12-15. */
export function createData(today: string): PreviewData {
  const random = createRandom(20261225);
  let lastId = 0;
  const newId = () => `00000000-0000-4000-8000-${String(++lastId).padStart(12, '0')}`;

  const workbooks: PreviewWorkbook[] = [
    { id: newId(), name: WORKBOOK, owner: OWNER, sharedWith: [OTHER_USER] },
    { id: newId(), name: 'Holiday House', owner: OWNER, sharedWith: [] },
    { id: newId(), name: 'Family Trip', owner: OTHER_USER, sharedWith: [OWNER, NEW_USER] },
  ];
  const workbook_id = workbooks[0].id;
  const ownerRights = { is_admin: true, is_fixed_admin: true, allowed: true };
  const userRights = { is_admin: false, is_fixed_admin: false, allowed: true };
  const request = { ...userRights, allowed: false, requested_by: OTHER_USER };
  const users: UserInfo[] = [
    { email: OWNER, name: 'Alex Sample', picture: PICTURE, active_workbook: workbook_id, ...ownerRights },
    { email: OTHER_USER, name: 'Kim Sample', picture: '', active_workbook: workbooks[2].id, ...userRights },
    { email: NEW_USER, name: 'sam newcomer', picture: '', active_workbook: '', ...request },
  ];

  const accounts: Account[] = ACCOUNTS.flatMap(([type, names]) =>
    names.map((name) => ({ id: newId(), workbook_id, name, type, balance: centsToStr(0) }))
  );
  // empty workbooks, to see how the pages look without data
  workbooks.slice(1).forEach((workbook) =>
    accounts.push({
      id: newId(),
      workbook_id: workbook.id,
      name: 'Starting Balances (hidden)',
      type: AccountType.Opening,
      balance: centsToStr(0),
    })
  );
  const idOf = (name: string) => accounts.find((acc) => acc.workbook_id === workbook_id && acc.name === name)!.id;

  const transactions: Transaction[] = [];
  const add = (date: string, { from, to, cents, ...entry }: Omit<Entry, 'day'>) => {
    transactions.push({
      id: newId(),
      workbook_id,
      date,
      type: entry.type ?? TransactionType.Expense,
      description: entry.description,
      detail: entry.detail ?? '',
      order: transactions.length + 1,
      amount: centsToStr(cents),
      account_from: idOf(from),
      account_to: idOf(to),
      pending: entry.pending ?? false,
      recurring: entry.recurring ?? false,
      tag: entry.tag ?? '',
    });
  };

  const months = [...Array(MONTHS).keys()].map((i) =>
    dayjs(today)
      .startOf('month')
      .subtract(MONTHS - 1 - i, 'month')
  );
  const opening = { description: 'Starting balance', from: ACCOUNTS[4][1][0], type: TransactionType.Opening };
  const firstDay = months[0].format('YYYY-MM-DD');
  add(firstDay, { ...opening, to: 'Checking', cents: 412050 });
  add(firstDay, { ...opening, to: 'Savings', cents: 1250000 });
  add(firstDay, { ...opening, to: 'Cash', cents: 14000 });

  months.forEach((month, index) => {
    listMonthEntries(index, random)
      .map(({ day, ...entry }) => ({ date: month.date(day).format('YYYY-MM-DD'), entry }))
      .filter(({ date }) => date <= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach(({ date, entry }) => add(date, entry));
  });
  add(today, { description: 'Corner Grocery', from: 'Blue Visa', to: 'Groceries', cents: 2314, pending: true });
  add(today, { description: 'Book Nook', from: 'Blue Visa', to: 'Gifts', cents: 3650, pending: true, detail: 'For Mia' });

  const budgets: BudgetAccount[] = months.flatMap((month) =>
    Object.entries(BUDGETS).map(([name, dollars]) => ({
      id: newId(),
      workbook_id,
      account_id: idOf(name),
      amount: centsToStr(dollars * 100),
      month: month.format('YYYY-MM-DD'),
    }))
  );

  return { users, workbooks, accounts, budgets, transactions };
}
