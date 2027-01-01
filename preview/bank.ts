import { randomUUID } from 'crypto';
import dayjs from 'dayjs';
import express from 'express';
import { Account, BankAccount, BankAccountChoice, BankConnection, BankLink } from '@shared/types';

// Made-up banks for the preview. Nothing here talks to Plaid.

/** The banks to choose from in the made-up window. Each shows something that can happen. */
const BANKS: Record<string, { name: string; accounts: Pick<BankAccount, 'name' | 'mask' | 'balance'>[] }> = {
  river: {
    name: 'River Bank',
    accounts: [
      { name: 'Everyday Checking', mask: '1234', balance: '$3,210.55' },
      { name: 'High Yield Savings', mask: '9012', balance: '$21,040.10' },
    ],
  },
  card: { name: 'Card Company', accounts: [{ name: 'Blue Card', mask: '5678', balance: '-$842.17' }] },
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
  empty: { name: 'Bank without a list of accounts', accounts: [] },
  stuck: { name: "Bank that can't be disconnected", accounts: [{ name: 'Checking', mask: '1111', balance: '$1.00' }] },
};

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
  /** Sign-ins that were used already, with the number of tries. */
  const tries = new Map<string, number>();

  const listAccounts = (bank: string): BankAccount[] =>
    BANKS[bank].accounts.map((account) => ({ ...account, id: randomUUID(), account_id: null, start_date: null }));

  const connect = (workbook: string, bank: string) => {
    const connection: BankConnection = {
      id: randomUUID(),
      institution_id: bank,
      institution_name: BANKS[bank].name,
      error: null,
      accounts: listAccounts(bank),
    };
    connections.set(workbook, [...list(workbook), connection]);
    return connection;
  };

  const link = (account: BankAccount, name: string, start_date: string) => {
    account.account_id = accounts.find((acc) => acc.workbook_id === workbookId && acc.name === name)?.id ?? null;
    account.start_date = start_date;
  };

  const start = dayjs(today).subtract(12, 'day').format('YYYY-MM-DD');
  link(connect(workbookId, 'river').accounts[0], 'Checking', start);
  const card = connect(workbookId, 'card');
  link(card.accounts[0], 'Blue Visa', start);
  card.error = 'ITEM_LOGIN_REQUIRED';

  const api = express.Router({ mergeParams: true });
  type Params = { workbook: string; id: string };
  const find = ({ workbook, id }: Params) => list(workbook).find((connection) => connection.id === id)!;

  api.get<Params>('/', (req, res) => {
    res.json({ connections: list(req.params.workbook) });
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
    res.json({ connections: list(req.params.workbook) });
  });

  api.post<Params>('/connections/:id/accounts/load', (req, res) => {
    const connection = find(req.params);
    connection.error = null;
    if (connection.accounts.length === 0) {
      connection.accounts = listAccounts('other');
    }
    res.json({ connections: list(req.params.workbook) });
  });

  api.post<Params>('/connections/:id/accounts', (req, res) => {
    (req.body as BankAccountChoice[]).forEach((choice) => {
      Object.assign(find(req.params).accounts.find((account) => account.id === choice.id)!, choice);
    });
    res.json({ connections: list(req.params.workbook) });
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
    res.json({ connections: list(req.params.workbook) });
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
