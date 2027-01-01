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
  Workbook,
  WorldUpdate,
} from '@shared/types';
import { createBankApi } from './bank';
import { createData, NEW_USER, OTHER_USER, OWNER, PreviewWorkbook } from './data';

// Answers the app's requests with made-up data, to work on the pages without a database or Google.
// It never opens the real database or reads .env. Changes are kept in memory until it stops.

const PORT = Number(process.env.PREVIEW_PORT) || 3010;

const today = process.env.PREVIEW_TODAY || dayjs().format('YYYY-MM-DD');
const data = createData(today);
const bank = createBankApi(data.accounts, data.workbooks[0].id, today);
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

const findUser = (email: string) => data.users.find((user) => user.email === email);

/** The workbook as the signed-in user sees it. */
const toWorkbook = ({ id, name, owner, sharedWith }: PreviewWorkbook): Workbook => ({
  id,
  name,
  owner,
  owner_name: findUser(owner)!.name,
  users: owner === signedInAs ? sharedWith.map((email) => findUser(email)!) : [],
});

const listWorkbooks = () =>
  data.workbooks.filter(({ owner, sharedWith }) => [owner, ...sharedWith].includes(signedInAs!)).map(toWorkbook);

const addWorkbook = (name: string) => {
  const workbook = saveTo(data.workbooks, { name, owner: signedInAs, sharedWith: [] });
  const opening = { name: 'Starting Balances (hidden)', type: AccountType.Opening, balance: '$0.00' };
  saveTo<Account>(data.accounts, { workbook_id: workbook.id, ...opening });
  return workbook;
};

const listUsers = () => {
  const profile = getProfile();
  return profile.is_admin && profile.allowed ? data.users : undefined;
};

/** Removes new users who aren't allowed yet, and with whom nothing is shared any more. */
const removeUnusedRequests = () => {
  const isUsed = (email: string) => data.workbooks.some(({ sharedWith }) => sharedWith.includes(email));
  data.users = data.users.filter(({ allowed, email, requested_by }) => allowed || !requested_by || isUsed(email));
};

const getWorld = (): WorldUpdate => {
  const profile = getProfile();
  if (!profile.allowed) {
    return { profile };
  }
  if (!listWorkbooks().some((workbook) => workbook.id === profile.active_workbook)) {
    profile.active_workbook = (listWorkbooks()[0] ?? addWorkbook('Default')).id;
  }
  const id = profile.active_workbook;
  return {
    profile,
    ...calculate(id),
    budgets: inWorkbook(data.budgets, id),
    transactions: inWorkbook(data.transactions, id),
    workbooks: listWorkbooks(),
    userList: listUsers(),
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
    bankSync: true,
  });
});

api.get('/preview/plaid.js', (_, res) => {
  res.type('js').send(bank.script);
});

// /api/auth/login?user=new shows what somebody sees who isn't approved yet, ?user=stranger who isn't invited,
// and ?user=other signs in the user with whom a workbook is shared
api.get('/auth/login', (req, res) => {
  if (req.query.user === 'stranger') {
    signedInAs = undefined;
    res.redirect('/?login=denied');
    return;
  }
  signedInAs = { new: NEW_USER, other: OTHER_USER }[String(req.query.user)] ?? OWNER;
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
  res.json(listUsers() ?? [getProfile()]);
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
  data.workbooks = data.workbooks
    .filter(({ owner }) => owner !== email)
    .map((workbook) => ({ ...workbook, sharedWith: workbook.sharedWith.filter((user) => user !== email) }));
  data.users = data.users.filter((user) => user.email !== email);
  removeUnusedRequests();
  res.json(getWorld());
});

api.put('/users', (req, res) => {
  const user = data.users.find(({ email }) => email === (req.body.email ?? signedInAs))!;
  Object.assign(user, req.body, req.body.allowed && { requested_by: null });
  res.json(req.body.active_workbook ? getWorld() : { profile: user, workbooks: listWorkbooks() });
});

api.post('/workbooks', (req, res) => {
  const { id, name } = req.body;
  res.json(toWorkbook(id ? saveTo(data.workbooks, { id, name }) : addWorkbook(name)));
});

const sendSharing = (res: express.Response) => {
  removeUnusedRequests();
  res.json({ workbooks: listWorkbooks(), userList: listUsers() });
};

api.delete('/workbooks/:id', (req, res) => {
  removeFrom(data.workbooks, req.params.id);
  sendSharing(res);
});

api.post('/workbooks/:id/users', (req, res) => {
  const { email } = req.body;
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
    res.status(400).json({ message: `"${email}" isn't an email address` });
    return;
  }
  if (!findUser(email)) {
    const rights = { is_admin: false, is_fixed_admin: false, allowed: false, requested_by: signedInAs };
    data.users.push({ email, name: email, picture: '', active_workbook: '', ...rights });
  }
  data.workbooks.find(({ id }) => id === req.params.id)!.sharedWith.push(email);
  sendSharing(res);
});

const removeSharing = (id: string, email?: string) => {
  const workbook = data.workbooks.find((workbook) => workbook.id === id)!;
  workbook.sharedWith = workbook.sharedWith.filter((user) => user !== email);
};

api.delete('/workbooks/:id/users', (req, res) => {
  removeSharing(req.params.id, req.body.email);
  sendSharing(res);
});

api.post('/workbooks/:id/leave', (req, res) => {
  removeSharing(req.params.id, signedInAs);
  sendSharing(res);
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
    bank.unlink(id);
  }
  const account = saveTo<Account>(data.accounts, { id, type: AccountType.Removed });
  res.json({ accounts: [account] });
});

api.post('/accounts/:workbook_id/:id/restore', (req, res) => {
  const { name, type } = req.body;
  saveTo<Account>(data.accounts, { id: req.params.id, name, type });
  res.json(calculate(req.params.workbook_id));
});

api.use('/bank/:workbook', bank.api);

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
