import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, BudgetAccount, Transaction, UserInfo, Workbook, WorldUpdate } from '../types';
import { createStore } from './createStore';
import { Actions, Selectors } from './slices';

const profile = { email: 'me@test', active_workbook: 'wb', allowed: true } as UserInfo;
const workbook: Workbook = { id: 'wb', name: 'Shared', owner: 'other@test', owner_name: 'Other', users: [] };
const trans = (id: string, description = '') => ({ id, workbook_id: 'wb', description }) as Transaction;

describe('loading a shared workbook again', () => {
  let answers: Record<string, (world: WorldUpdate) => void>;
  let store: ReturnType<typeof createStore>;
  const list = () => Selectors.transactions(store.getState())?.map(({ id, description }) => id + description);
  const answer = async (url: string, world: WorldUpdate) => {
    await vi.waitFor(() => expect(answers[url]).toBeDefined());
    answers[url](world);
    await vi.waitFor(() => expect(Selectors.ajaxState(store.getState()).messages).not.toContain(url));
    await new Promise((resolve) => setTimeout(resolve));
  };

  beforeEach(() => {
    answers = {};
    vi.stubGlobal('fetch', (url: string) => {
      return new Promise((resolve) => (answers[url] = (world) => resolve(Response.json(world))));
    });
    store = createStore({ profile, workbooks: [workbook], transactions: [trans('1'), trans('2')] });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('drops what others have deleted', async () => {
    store.dispatch(Actions.reloadWorld());
    await answer('/api/userinfo', { profile, workbooks: [], transactions: [trans('2', ' new'), trans('3')] });
    expect(list()).toEqual(['2 new', '3']);
    expect(Selectors.workbooks(store.getState())).toEqual([]);
  });

  it('ignores an answer that is older than a saved change', async () => {
    store.dispatch(Actions.reloadWorld());
    store.dispatch(Actions.saveTransaction({ workbookId: 'wb', trans: { description: 'mine' } }));
    await answer('/api/transactions/wb', { transactions: [trans('3')] });
    await answer('/api/userinfo', { profile, transactions: [trans('1')] });
    expect(list()).toEqual(['1', '2', '3']);
    expect(Selectors.ajaxState(store.getState()).count).toBe(0);
  });

  it('merges a saved change', async () => {
    store.dispatch(Actions.saveTransaction({ workbookId: 'wb', trans: trans('2') }));
    await answer('/api/transactions/wb', { transactions: [trans('2', ' changed')] });
    expect(list()).toEqual(['1', '2 changed']);
    expect(Selectors.workbooks(store.getState())).toEqual([workbook]);
  });
});

describe('saving several changes quickly', () => {
  let answers: ((world: unknown, status?: number) => void)[];
  let store: ReturnType<typeof createStore>;
  const list = () => Selectors.transactions(store.getState())?.map(({ id }) => id);
  const save = (description: string) =>
    store.dispatch(Actions.saveTransaction({ workbookId: 'wb', trans: { description } }));
  const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

  beforeEach(() => {
    answers = [];
    vi.stubGlobal('fetch', () => {
      return new Promise((resolve) => answers.push((body, status) => resolve(Response.json(body, { status }))));
    });
    store = createStore({ profile, workbooks: [workbook], transactions: [], budgets: [] });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('sends one after another and shows all of them', async () => {
    const account = (balance: string) => ({ id: 'acc', balance }) as Account;
    save('first');
    save('second');
    await settle();
    expect(answers).toHaveLength(1);
    answers[0]({ transactions: [trans('1')], accounts: [account('10.00')] });
    await settle();
    expect(answers).toHaveLength(2);
    answers[1]({ transactions: [trans('2')], accounts: [account('30.00')] });
    await settle();
    expect(list()).toEqual(['1', '2']);
    expect(Selectors.accounts(store.getState())).toEqual([account('30.00')]);
    expect(Selectors.ajaxState(store.getState()).count).toBe(0);
  });

  it('goes on after a failed one', async () => {
    save('first');
    save('second');
    await settle();
    answers[0]({ message: 'no' }, 500);
    await settle();
    answers[1]({ transactions: [trans('2')] });
    await settle();
    expect(list()).toEqual(['2']);
    expect(Selectors.ajaxState(store.getState()).count).toBe(0);
  });

  it('shows all budgets', async () => {
    const budget = (id: string) => ({ id }) as BudgetAccount;
    store.dispatch(Actions.saveBudget({ workbookId: 'wb', budget: {} }));
    store.dispatch(Actions.saveBudget({ workbookId: 'wb', budget: {} }));
    await settle();
    answers[0](budget('1'));
    await settle();
    answers[1](budget('2'));
    await settle();
    expect(Selectors.budgets(store.getState())).toEqual([budget('1'), budget('2')]);
  });

  it('shows all users that were allowed', async () => {
    const user = (email: string, allowed: boolean) => ({ email, allowed }) as UserInfo;
    store = createStore({ profile, userList: [user('a@test', false), user('b@test', false)] });
    store.dispatch(Actions.updateUser(user('a@test', true)));
    store.dispatch(Actions.updateUser(user('b@test', true)));
    await settle();
    answers[0]({ profile: user('a@test', true) });
    await settle();
    answers[1]({ profile: user('b@test', true) });
    await settle();
    expect(Selectors.userList(store.getState())).toEqual([user('a@test', true), user('b@test', true)]);
  });
});
