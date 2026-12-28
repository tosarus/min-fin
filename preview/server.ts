import { randomUUID } from 'crypto';
import dayjs from 'dayjs';
import express from 'express';
import { buildCashFlows, centsToStr, previousMonth, strToCents, toExport, updateAccounts } from '@shared/calcs';
import {
  Account,
  AccountType,
  BudgetAccount,
  CashFlow,
  getAssetAccountTypes,
  Transaction,
  WorldUpdate,
} from '@shared/types';
import { createData, NEW_USER, OWNER } from './data';

// Answers the app's requests with made-up data, to work on the pages without a database or Google.
// It never opens the real database or reads .env. Changes are kept in memory until it stops.

const PORT = Number(process.env.PREVIEW_PORT) || 3010;

const data = createData(process.env.PREVIEW_TODAY || dayjs().format('YYYY-MM-DD'));
let signedInAs: string | undefined = OWNER;

const getProfile = () => data.users.find((user) => user.email === signedInAs)!;

const inWorkbook = <T extends { workbook_id: string }>(list: T[], workbookId: string) =>
  list.filter((item) => item.workbook_id === workbookId);

/** Adds the item, or changes the one with the same id. */
const saveTo = <T extends { id: string }>(list: T[], item: Partial<T>): T => {
  const found = list.find((old) => old.id === item.id);
  if (found) {
    return Object.assign(found, item);
  }
  const added = { ...item, id: randomUUID() } as T;
  list.push(added);
  return added;
};

const removeFrom = <T extends { id: string }>(list: T[], id: string) => {
  const index = list.findIndex((item) => item.id === id);
  if (index > -1) {
    list.splice(index, 1);
  }
  return { id };
};

/** Removed bank accounts and cards. They keep their cash flows, which budgets add up. */
const removedAssets = new Set<string>();

/** Recalculates the balances of the accounts and lists their history, oldest first and pending last. */
const calculate = (workbookId: string) => {
  const accounts = inWorkbook(data.accounts, workbookId);
  const assets = accounts.filter(
    (acc) => getAssetAccountTypes().includes(acc.type) || (acc.type === AccountType.Removed && removedAssets.has(acc.id))
  );
  const transactions = inWorkbook(data.transactions, workbookId).sort(
    (a, b) => Number(a.pending) - Number(b.pending) || a.date.localeCompare(b.date) || a.order - b.order
  );
  const byId = new Map(transactions.map((trans) => [trans.id, trans]));
  const assetIds = new Set(assets.map((acc) => acc.id));
  const flows = buildCashFlows(transactions).filter((flow) => assetIds.has(flow.account_id));

  assets.forEach((acc) => (acc.balance = centsToStr(0)));
  updateAccounts(assets, flows, []);

  const running = new Map<string, number>();
  const cashFlows = flows.map((flow): CashFlow => {
    const { date, type, description, detail = '', order, pending, recurring, tag = '' } = byId.get(flow.transaction_id)!;
    const cents = (running.get(flow.account_id) ?? 0) + strToCents(flow.amount);
    running.set(flow.account_id, cents);
    return { ...flow, date, type, description, detail, order, pending, recurring, tag, balance: centsToStr(cents) };
  });
  return { accounts, cashFlows };
};

const getWorld = (): WorldUpdate => {
  const profile = getProfile();
  if (!profile.allowed) {
    return { profile };
  }
  const id = profile.active_workbook;
  return {
    profile,
    ...calculate(id),
    budgets: inWorkbook(data.budgets, id),
    transactions: inWorkbook(data.transactions, id),
    workbooks: data.workbooks,
  };
};

const listFlowIds = (trans?: Transaction): [string, string][] =>
  trans
    ? [
        [trans.id, trans.account_from],
        [trans.id, trans.account_to],
      ]
    : [];

const api = express.Router();
api.use(express.json({ limit: '5mb' }));

// APP_ENV=PPE shows how the app looks on PPE
api.get('/public/info', (_, res) => {
  const environment = process.env.APP_ENV || undefined;
  res.json({
    commit: 'preview',
    commitUrl: 'https://github.com/tosarus/min-fin',
    environment,
    branch: environment && 'fixes',
  });
});

// /api/auth/login?user=new shows what somebody sees who isn't approved yet, and ?user=stranger who isn't invited
api.get('/auth/login', (req, res) => {
  if (req.query.user === 'stranger') {
    signedInAs = undefined;
    res.redirect('/?login=denied');
    return;
  }
  signedInAs = req.query.user === 'new' ? NEW_USER : OWNER;
  res.redirect('/');
});

api.post('/auth/logout', (_, res) => {
  signedInAs = undefined;
  res.sendStatus(204);
});

api.use((_, res, next) => {
  if (signedInAs) {
    next();
  } else {
    res.status(401).json({ message: 'Please sign in again' });
  }
});

api.get('/userinfo', (_, res) => {
  res.json(getWorld());
});

api.get('/users', (_, res) => {
  const profile = getProfile();
  res.json(profile.is_admin && profile.allowed ? data.users : [profile]);
});

api.post('/users', (req, res) => {
  const email = String(req.body.email).trim().toLowerCase();
  if (data.users.some((user) => user.email === email)) {
    res.status(400).json({ message: `${email} is already in the list` });
    return;
  }
  const rights = { is_admin: false, is_fixed_admin: false, allowed: true };
  const user = { email, name: email, picture: '', active_workbook: '', ...rights };
  data.users.push(user);
  res.json(user);
});

api.delete('/users', (req, res) => {
  const { email } = req.body;
  data.users = data.users.filter((user) => user.email !== email);
  res.json({ email });
});

api.put('/users', (req, res) => {
  const user = data.users.find(({ email }) => email === (req.body.email ?? signedInAs))!;
  Object.assign(user, req.body);
  res.json(req.body.active_workbook ? getWorld() : { profile: user });
});

api.post('/workbooks', (req, res) => {
  const workbook = saveTo(data.workbooks, req.body);
  if (!req.body.id) {
    const name = 'Starting Balances (hidden)';
    saveTo<Account>(data.accounts, { workbook_id: workbook.id, name, type: AccountType.Opening, balance: '$0.00' });
  }
  res.json(workbook);
});

api.delete('/workbooks/:id', (req, res) => {
  res.json(removeFrom(data.workbooks, req.params.id));
});

api.post('/accounts/:workbook_id', (req, res) => {
  const isNew = !req.body.id;
  const { workbook_id } = req.params;
  res.json(saveTo<Account>(data.accounts, { ...(isNew && { workbook_id, balance: '$0.00' }), ...req.body }));
});

api.delete('/accounts/:workbook_id/:id', (req, res) => {
  const { id } = req.params;
  if (data.accounts.some((acc) => acc.id === id && getAssetAccountTypes().includes(acc.type))) {
    removedAssets.add(id);
  }
  const account = saveTo<Account>(data.accounts, { id, type: AccountType.Removed });
  res.json({ accounts: [account] });
});

api.post('/accounts/:workbook_id/:id/restore', (req, res) => {
  const { name, type } = req.body;
  saveTo<Account>(data.accounts, { id: req.params.id, name, type });
  res.json(calculate(req.params.workbook_id));
});

api.post('/budgets/:workbook_id', (req, res) => {
  res.json(saveTo<BudgetAccount>(data.budgets, { ...req.body, workbook_id: req.params.workbook_id }));
});

api.post('/budgets/:workbook_id/copy/:type/:month', (req, res) => {
  const { workbook_id, type, month } = req.params;
  const ids = new Set(data.accounts.filter((acc) => acc.type === type).map((acc) => acc.id));
  const list = (m: string) =>
    inWorkbook(data.budgets, workbook_id).filter((budget) => budget.month === m && ids.has(budget.account_id));
  const planned = new Set(list(month).map((budget) => budget.account_id));
  list(previousMonth(month))
    .filter((budget) => !planned.has(budget.account_id))
    .forEach((budget) => saveTo<BudgetAccount>(data.budgets, { ...budget, id: undefined, month }));
  res.json({ budgets: list(month) });
});

api.delete('/budgets/:workbook_id/:id', (req, res) => {
  res.json(removeFrom(data.budgets, req.params.id));
});

api.get('/transactions/:workbook_id/export', (req, res) => {
  const { workbook_id } = req.params;
  res.json(toExport(inWorkbook(data.accounts, workbook_id), inWorkbook(data.transactions, workbook_id)));
});

api.post('/transactions/:workbook_id/cashflows', (req, res) => {
  res.json(calculate(req.params.workbook_id));
});

api.post('/transactions/:workbook_id', (req, res) => {
  const { workbook_id } = req.params;
  const old = structuredClone(data.transactions.find((trans) => trans.id === req.body.id));
  const order = old?.order ?? Math.max(0, ...data.transactions.map((trans) => trans.order)) + 1;
  const amount = centsToStr(strToCents(req.body.amount));
  const saved = saveTo<Transaction>(data.transactions, { ...req.body, workbook_id, order, amount });
  res.json({ ...calculate(workbook_id), transactions: [saved], removedFlows: listFlowIds(old) });
});

api.delete('/transactions/:workbook_id/:id', (req, res) => {
  const { workbook_id, id } = req.params;
  const old = data.transactions.find((trans) => trans.id === id);
  removeFrom(data.transactions, id);
  res.json({ ...calculate(workbook_id), removedTrans: [id], removedFlows: listFlowIds(old) });
});

api.use((_, res) => {
  res.status(501).json({ message: 'Import is not part of the preview' });
});

const app = express();
app.use('/api', api);
app.listen(PORT, 'localhost', () => {
  console.log('Preview with made-up data: open http://localhost:3000');
});
