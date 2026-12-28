import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Transaction, UserInfo, Workbook, WorldUpdate } from '../types';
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
