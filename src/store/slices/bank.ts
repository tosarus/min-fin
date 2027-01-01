import { Action } from 'redux';
import { put } from 'redux-saga/effects';
import { createSliceSaga, SagaType } from 'redux-toolkit-saga';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { BankAccountChoice, BankInfo } from '../../types';
import { ApiError, BankClient } from '../clients';
import { callApi, callSave } from '../sagaCallers';

type LoadedConnections = BankInfo & { workbookId: string };

const initialState = null as LoadedConnections | null;

const {
  name,
  reducer: bankReducer,
  actions: { loadConnectionsDone, syncBankDone },
} = createSlice({
  name: 'bank',
  initialState,
  reducers: {
    loadConnectionsDone: (_, { payload }: PayloadAction<LoadedConnections>) => payload,
    /** A bank can be slow, so another workbook may be open by now. */
    syncBankDone: (state, { payload }: PayloadAction<LoadedConnections>) =>
      state?.workbookId === payload.workbookId ? payload : state,
  },
});

const {
  reducer: syncingBanksReducer,
  actions: { startSync, endSync },
} = createSlice({
  name: 'syncingBanks',
  initialState: [] as string[],
  reducers: {
    startSync: (state, { payload: id }: PayloadAction<string>) => [...state, id],
    endSync: (state, { payload: id }: PayloadAction<string>) => state.filter((other) => other !== id),
  },
});

/** Something wasn't deleted, because a bank can't be disconnected at Plaid. */
interface StuckBank {
  message: string;
  /** Deletes it anyway. */
  retry: Action;
}

const {
  reducer: stuckBankReducer,
  actions: { askAboutStuckBank, closeStuckBank },
} = createSlice({
  name: 'stuckBank',
  initialState: null as StuckBank | null,
  reducers: {
    askAboutStuckBank: (_, { payload }: PayloadAction<StuckBank>) => payload,
    closeStuckBank: () => null,
  },
});

/** Like `callSave` for a removal, but asks again when a bank can't be disconnected at Plaid. */
export function* callRemoval<T>(action: (param: T) => Action, message: string, save: () => Promise<T>, retry: Action): any {
  const answer = (result: Action) => result;
  yield callSave(answer, message, () =>
    save().then(action, (error) => {
      if (error instanceof ApiError && error.status === 409) {
        return askAboutStuckBank({ message: error.message, retry });
      }
      throw error;
    })
  );
}

const request = async (workbookId: string, call: (client: BankClient) => Promise<BankInfo>): Promise<LoadedConnections> => ({
  workbookId,
  ...(await call(new BankClient())),
});

type OfConnection = { workbookId: string; id: string };

const { saga, actions } = createSliceSaga({
  name,
  caseSagas: {
    *loadConnections({ payload: workbookId }: PayloadAction<string>) {
      yield callApi(loadConnectionsDone, 'Loading connections', () =>
        request(workbookId, (bank) => bank.getInfo(workbookId))
      );
    },
    /** Nothing waits for it, unlike a save, because a bank can be slow. */
    *syncBank({ payload: { workbookId, id } }: PayloadAction<OfConnection>) {
      yield put(startSync(id));
      yield callApi(syncBankDone, 'Syncing', () => request(workbookId, (bank) => bank.sync(workbookId, id)));
      yield put(endSync(id));
    },
    *loadBankAccounts({ payload: { workbookId, id } }: PayloadAction<OfConnection>) {
      yield callSave(loadConnectionsDone, 'Loading accounts from the bank', () =>
        request(workbookId, (bank) => bank.loadAccounts(workbookId, id))
      );
    },
    *chooseBankAccounts({
      payload: { workbookId, id, choices },
    }: PayloadAction<OfConnection & { choices: BankAccountChoice[] }>) {
      yield callSave(loadConnectionsDone, 'Saving accounts of the bank', () =>
        request(workbookId, (bank) => bank.chooseAccounts(workbookId, id, choices))
      );
    },
    *disconnectBank({ payload, type }: PayloadAction<OfConnection & { anyway?: boolean }>) {
      const { workbookId, id, anyway } = payload;
      yield callRemoval(
        loadConnectionsDone,
        'Disconnecting bank',
        () => request(workbookId, (bank) => bank.disconnect(workbookId, id, anyway)),
        { type, payload: { ...payload, anyway: true } } as Action
      );
    },
  },
  sagaType: SagaType.TakeEvery,
});

const reducer = {
  loadedConnections: bankReducer,
  stuckBank: stuckBankReducer,
  syncingBanks: syncingBanksReducer,
};

interface BankStore {
  loadedConnections: typeof initialState;
  stuckBank: StuckBank | null;
  syncingBanks: string[];
}

function selectors<Store extends BankStore>() {
  return {
    loadedConnections: (store: Store) => store.loadedConnections,
    stuckBank: (store: Store) => store.stuckBank,
    /** The ids of the connections that are synced right now. */
    syncingBanks: (store: Store) => store.syncingBanks,
  };
}

export default {
  actions: { ...actions, closeStuckBank },
  reducer,
  saga,
  selectors,
};
