import { Action } from 'redux';
import { createSliceSaga, SagaType } from 'redux-toolkit-saga';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { BankAccountChoice, BankConnection, BankInfo } from '../../types';
import { ApiError, BankClient } from '../clients';
import { callApi, callSave } from '../sagaCallers';

type LoadedConnections = { workbookId: string; connections: BankConnection[] };

const initialState = null as LoadedConnections | null;

const {
  name,
  reducer: bankReducer,
  actions: { loadConnectionsDone },
} = createSlice({
  name: 'bank',
  initialState,
  reducers: {
    loadConnectionsDone: (_, { payload }: PayloadAction<LoadedConnections>) => payload,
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
};

function selectors<Store extends { loadedConnections: typeof initialState; stuckBank: StuckBank | null }>() {
  return {
    loadedConnections: (store: Store) => store.loadedConnections,
    stuckBank: (store: Store) => store.stuckBank,
  };
}

export default {
  actions: { ...actions, closeStuckBank },
  reducer,
  saga,
  selectors,
};
