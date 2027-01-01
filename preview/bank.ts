import { randomUUID } from 'crypto';
import dayjs from 'dayjs';
import express from 'express';
import {
  BANK_SYNC_MINUTES,
  Account,
  BankAccount,
  BankAccountChoice,
  BankConnection,
  BankError,
  BankInfo,
  BankLink,
  BankTransaction,
} from '@shared/types';

// Made-up banks for the preview. Nothing here talks to Plaid.

type MadeUpAccount = Pick<BankAccount, 'name' | 'mask' | 'balance'> & Partial<BankAccount>;

/** The banks to choose from in the made-up window. Each shows something that can happen. */
const BANKS: Record<string, { name: string; accounts: MadeUpAccount[] }> = {
  river: {
    name: 'River Bank',
    accounts: [
      { name: 'Everyday Checking', mask: '1234', balance: '$3,210.55', pending: '-$48.20' },
      { name: 'High Yield Savings', mask: '9012', balance: '$21,040.10' },
    ],
  },
  card: {
    name: 'Card Company',
    accounts: [{ name: 'Blue Card', mask: '5678', balance: '-$842.17', pending: '-$42.10', credit_limit: '$10,000.00' }],
  },
  other: {
    name: 'Hill Credit Union',
    accounts: [
      { name: 'Share Draft', mask: '0042', balance: '$150.00' },
      { name: 'Rewards Mastercard with a long name from the bank', mask: '7788', balance: null },
    ],
  },
  unsaved: {
    name: 'Bank that is only saved the second time',
    accounts: [{ name: 'Checking', mask: null, balance: '$5.00' }],
  },
  renamed: {
    name: 'Bank that renames its account',
    accounts: [{ name: 'Old Checking', mask: '2222', balance: '$75.00' }],
  },
  empty: { name: 'Bank without a list of accounts', accounts: [] },
  stuck: { name: "Bank that can't be disconnected", accounts: [{ name: 'Checking', mask: '1111', balance: '$1.00' }] },
};

type MadeUpTransaction = [daysAgo: number, amount: string, description: string, merchant?: string, daysBefore?: number];

/** What the banks show for the synced accounts. */
const CHECKING: MadeUpTransaction[] = [
  [1, '-$23.14', 'SQ *CORNER GROCERY 0423', 'Corner Grocery', 2],
  [2, '-$100.00', 'BIG STORE 00012', 'Big Store'],
  [2, '-$1.50', 'CANTEEN VENDING'],
  [3, '-$1.50', 'CANTEEN VENDING'],
  [5, '$1,840.00', 'EXAMPLE INC PAYROLL PPD ID 0000000000'],
  [7, '-$56.07', 'FUEL STOP 0042 SOMEWHERE WA', 'Fuel Stop', 1],
  [9, '-$250.00', 'ONLINE PAYMENT TO CARD COMPANY THANK YOU REF 000000000000000000000000'],
];
const CARD: MadeUpTransaction[] = [
  [4, '-$18.20', 'NOODLE PLACE', 'Noodle Place', 1],
  [9, '$250.00', 'PAYMENT RECEIVED THANK YOU'],
];
/** Comes with the first sync. */
const NEW: MadeUpTransaction = [0, '-$12.40', 'CORNER BAKERY 11', 'Corner Bakery', 1];

/** Stands in for Plaid's script, with the parts of it that the app uses. */
const SCRIPT = `window.Plaid = { create: ({ token, onSuccess, onExit }) => {
  const box = document.createElement('div');
  box.style = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#0008';
  const panel = document.createElement('div');
  panel.setAttribute('role', 'dialog');
  panel.style = 'display:grid;gap:8px;width:min(340px,90vw);padding:20px;border-radius:12px;background:#fff';
  panel.append("A made-up window in place of Plaid's");
  const add = (text, action) => {
    const button = document.createElement('button');
    button.textContent = text;
    button.style = 'padding:10px';
    button.onclick = () => { box.remove(); action(); };
    panel.append(button);
  };
  const banks = ${JSON.stringify(Object.entries(BANKS).map(([id, { name }]) => ({ institution_id: id, name })))};
  banks
    .filter(({ institution_id }) => token === 'new' || token === institution_id)
    .forEach((institution) => add('Sign in at ' + institution.name, () => onSuccess(crypto.randomUUID(), { institution })));
  add('Cancel', () => onExit(null));
  box.append(panel);
  return { open: () => document.body.append(box), destroy: () => box.remove() };
} };`;

export const createBankApi = (accounts: Account[], workbookId: string, today: string) => {
  const connections = new Map<string, BankConnection[]>();
  const list = (workbook: string) => connections.get(workbook) ?? [];
  const transactions: BankTransaction[] = [];
  const getInfo = (workbook: string): BankInfo => {
    const synced = list(workbook).flatMap((connection) => connection.accounts.map((account) => account.account_id));
    return {
      connections: list(workbook),
      transactions: transactions.filter((transaction) => synced.includes(transaction.account_id)),
    };
  };
  /** Sign-ins that were used already, with the number of tries. */
  const tries = new Map<string, number>();

  const listAccounts = (bank: string): BankAccount[] =>
    BANKS[bank].accounts.map((account) => ({
      pending: null,
      credit_limit: null,
      statement_date: null,
      statement_balance: null,
      minimum_payment: null,
      payment_due_date: null,
      ...account,
      id: randomUUID(),
      account_id: null,
      start_date: null,
      is_read: false,
    }));

  const connect = (workbook: string, bank: string) => {
    const connection: BankConnection = {
      id: randomUUID(),
      institution_id: bank,
      institution_name: BANKS[bank].name,
      synced_at: null,
      updated_at: null,
      error: null,
      accounts: listAccounts(bank),
    };
    connections.set(workbook, [...list(workbook), connection]);
    return connection;
  };

  const link = (account: BankAccount, name: string, start_date: string) => {
    account.account_id = accounts.find((acc) => acc.workbook_id === workbookId && acc.name === name)?.id ?? null;
    account.start_date = start_date;
    account.is_read = true;
  };

  const start = dayjs(today).subtract(12, 'day').format('YYYY-MM-DD');
  const addTransaction = (account_id: string, transaction: MadeUpTransaction) => {
    const [daysAgo, amount, description, merchant = null, daysBefore] = transaction;
    const getDate = (days: number) => dayjs(today).subtract(days, 'day').format('YYYY-MM-DD');
    const posted_date = getDate(daysAgo);
    const purchase_date = daysBefore ? getDate(daysAgo + daysBefore) : null;
    transactions.push({ id: randomUUID(), account_id, posted_date, purchase_date, amount, description, merchant });
    transactions.sort((a, b) => b.posted_date.localeCompare(a.posted_date));
  };

  const river = connect(workbookId, 'river');
  river.synced_at = dayjs().subtract(3, 'hour').toISOString();
  river.updated_at = dayjs().subtract(9, 'hour').toISOString();
  const [checking] = river.accounts;
  link(checking, 'Checking', start);
  CHECKING.forEach((transaction) => addTransaction(checking.account_id!, transaction));
  const card = connect(workbookId, 'card');
  card.synced_at = dayjs().subtract(3, 'hour').toISOString();
  card.updated_at = dayjs().subtract(4, 'day').toISOString();
  link(card.accounts[0], 'Blue Visa', start);
  Object.assign(card.accounts[0], {
    statement_date: dayjs(today).subtract(8, 'day').format('YYYY-MM-DD'),
    statement_balance: '-$812.44',
    minimum_payment: '$35.00',
    payment_due_date: dayjs(today).add(17, 'day').format('YYYY-MM-DD'),
  });
  CARD.forEach((transaction) => addTransaction(card.accounts[0].account_id!, transaction));
  card.error = BankError.SignIn;

  const api = express.Router({ mergeParams: true });
  type Params = { workbook: string; id: string };
  const find = ({ workbook, id }: Params) => list(workbook).find((connection) => connection.id === id)!;

  api.get<Params>('/', (req, res) => {
    res.json(getInfo(req.params.workbook));
  });

  api.post<Params>('/connections/:id/sync', async (req, res) => {
    const connection = find(req.params);
    const { institution_id, institution_name, synced_at } = connection;
    if (synced_at && dayjs().diff(synced_at, 'minute') < BANK_SYNC_MINUTES) {
      const message = `${institution_name} was synced less than ${BANK_SYNC_MINUTES} minutes ago. Please wait a little`;
      res.status(429).json({ message });
      return;
    }
    connection.synced_at = new Date().toISOString();
    // as slow as a fast bank
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (institution_id === 'other') {
      connection.error = synced_at ? null : BankError.NotReady;
    }
    if (institution_id === 'renamed' && connection.accounts.length === 1) {
      Object.assign(connection.accounts[0], { balance: null });
      connection.accounts.push({ ...listAccounts('renamed')[0], name: 'New Checking' });
      connection.error = BankError.AccountMissing;
    } else if (!connection.error) {
      connection.accounts.forEach((account) => (account.is_read = account.account_id !== null));
      connection.updated_at = dayjs().subtract(1, 'hour').toISOString();
    }
    if (connection === river && checking.account_id && !transactions.some(({ description }) => description === NEW[2])) {
      addTransaction(checking.account_id, NEW);
    }
    res.json(getInfo(req.params.workbook));
  });

  const sendLink = (res: express.Response, token: string) => {
    const link: BankLink = { token, script: '/api/preview/plaid.js' };
    res.json(link);
  };
  api.post<Params>('/link', (_, res) => sendLink(res, 'new'));
  api.post<Params>('/connections/:id/link', (req, res) => sendLink(res, find(req.params).institution_id));

  api.post<Params>('/connections', (req, res) => {
    const { institution_id, public_token } = req.body;
    const count = (tries.get(public_token) ?? 0) + 1;
    tries.set(public_token, count);
    if (institution_id === 'unsaved' && count === 1) {
      res.status(500).json({ message: 'Internal Server Error' });
      return;
    }
    if (count === 1 || (institution_id === 'unsaved' && count === 2)) {
      connect(req.params.workbook, institution_id);
    }
    res.json(getInfo(req.params.workbook));
  });

  api.post<Params>('/connections/:id/accounts/load', (req, res) => {
    const connection = find(req.params);
    connection.error = null;
    if (connection.accounts.length === 0) {
      connection.accounts = listAccounts('other');
    }
    res.json(getInfo(req.params.workbook));
  });

  api.post<Params>('/connections/:id/accounts', (req, res) => {
    const connection = find(req.params);
    (req.body as BankAccountChoice[]).forEach((choice) => {
      const account = connection.accounts.find(({ id }) => id === choice.id)!;
      const isSame = account.account_id === choice.account_id && account.start_date === choice.start_date;
      Object.assign(account, choice, { is_read: isSame && account.is_read });
    });
    if (connection.error === BankError.AccountMissing && connection.accounts.some(({ name }) => name === 'New Checking')) {
      connection.accounts = connection.accounts.filter(({ account_id, balance }) => account_id || balance);
      connection.error = null;
    }
    res.json(getInfo(req.params.workbook));
  });

  api.delete<Params>('/connections/:id', (req, res) => {
    const { institution_id, institution_name } = find(req.params);
    if (institution_id === 'stuck' && !req.body.anyway) {
      const message =
        `The access to ${institution_name} (Dx9kQ2example7Lw) can't be used, so it can't be disconnected at Plaid. ` +
        "If the settings of the server were changed, put them back. Otherwise Plaid's support can remove it, with the id in brackets";
      res.status(409).json({ message });
      return;
    }
    connections.set(
      req.params.workbook,
      list(req.params.workbook).filter((connection) => connection.id !== req.params.id)
    );
    res.json(getInfo(req.params.workbook));
  });

  return {
    api,
    script: SCRIPT,
    /** Stops syncing a removed account. */
    unlink: (accountId: string) =>
      [...connections.values()]
        .flat()
        .flatMap((connection) => connection.accounts)
        .filter((account) => account.account_id === accountId)
        .forEach((account) => Object.assign(account, { account_id: null, start_date: null })),
  };
};
