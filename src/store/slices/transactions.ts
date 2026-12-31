import { createSliceSaga, SagaType } from 'redux-toolkit-saga';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CashFlow, ExportedWorkbook, Transaction, WorldUpdate } from '../../types';
import { TransactionClient } from '../clients';
import { callSave } from '../sagaCallers';
import { applyWorldUpdate } from './actions';

const initialState = {
  cashFlows: null as CashFlow[] | null,
  transactions: null as Transaction[] | null,
};

const { name, reducer: transactionsReducer } = createSlice({
  name: 'transactions',
  initialState: initialState.transactions,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(
      applyWorldUpdate.type,
      (state, { payload: { transactions = [], removedTrans = [] } }: PayloadAction<WorldUpdate>) => {
        if (!state) {
          return transactions;
        }
        transactions.forEach((update) => {
          const index = state.findIndex((trans) => trans.id === update.id);
          if (index > -1) {
            state.splice(index, 1, update);
          } else {
            state.push(update);
          }
        });
        removedTrans.forEach((id) => {
          const index = state.findIndex((trans) => trans.id === id);
          if (index > -1) {
            state.splice(index, 1);
          }
        });
      }
    );
  },
});

const { saga, actions } = createSliceSaga({
  name,
  caseSagas: {
    *updateCashFlows({ payload: id }: PayloadAction<string>) {
      yield callSave(applyWorldUpdate, 'Updating cash flows', () => new TransactionClient().updateCashFlows(id));
    },
    *saveTransaction({
      payload: { workbookId, trans },
    }: PayloadAction<{ workbookId: string; trans: Partial<Transaction> }>) {
      yield callSave(applyWorldUpdate, 'Saving transaction', () => new TransactionClient().save(workbookId, trans));
    },
    *removeTransaction({ payload: { workbookId, id } }: PayloadAction<{ workbookId: string; id: string }>) {
      yield callSave(applyWorldUpdate, 'Removing transaction', () => new TransactionClient().remove(workbookId, id));
    },
    *importTransactions({ payload: { workbookId, file } }: PayloadAction<{ workbookId: string; file: ExportedWorkbook }>) {
      yield callSave(applyWorldUpdate, 'Importing transactions', () => new TransactionClient().import(workbookId, file));
    },
  },
  sagaType: SagaType.TakeEvery,
});

const { reducer: cashFlowsReducer } = createSlice({
  name: 'cashFlows',
  initialState: initialState.cashFlows,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(
      applyWorldUpdate.type,
      (state, { payload: { cashFlows = [], removedTrans = [], removedFlows = [] } }: PayloadAction<WorldUpdate>) => {
        if (!state) {
          return cashFlows;
        }
        removedTrans.forEach((id) => {
          const index = state.findIndex((flow) => flow.transaction_id === id);
          if (index > -1) {
            state.splice(index, 1);
          }
        });
        removedFlows.forEach(([transaction_id, account_id]) => {
          const index = state.findIndex((flow) => flow.transaction_id === transaction_id && flow.account_id === account_id);
          if (index > -1) {
            state.splice(index, 1);
          }
        });
        // there can be thousands of updates, too many to search the whole list for each
        const getKey = (flow: CashFlow) => `${flow.transaction_id} ${flow.account_id}`;
        const positions = new Map(state.map((flow, index) => [getKey(flow), index]));
        cashFlows.forEach((update) => {
          const index = positions.get(getKey(update));
          if (index !== undefined) {
            state[index] = update;
          } else {
            state.push(update);
          }
        });
      }
    );
  },
});

const reducer = {
  cashFlows: cashFlowsReducer,
  transactions: transactionsReducer,
};

function selectors<Store extends typeof initialState>() {
  return {
    cashFlows: (store: Store) => store.cashFlows,
    transactions: (store: Store) => store.transactions,
  };
}

export default {
  actions,
  reducer,
  saga,
  selectors,
};
