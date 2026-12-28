import { createSliceSaga, SagaType } from 'redux-toolkit-saga';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Workbook, WorldUpdate } from '../../types';
import { WorkbooksClient } from '../clients';
import { callApi } from '../sagaCallers';
import { applyWorldUpdate } from './actions';

const initialState = null as Workbook[] | null;

const {
  name,
  reducer: workbooksReducer,
  actions: { listWorkbooksDone, getActiveWorkbookDone, saveWorkbookDone },
} = createSlice({
  name: 'workbooks',
  initialState,
  reducers: {
    listWorkbooksDone(state, { payload: workbookList }: PayloadAction<Workbook[]>) {
      return workbookList;
    },
    getActiveWorkbookDone(state, { payload: workbook }: PayloadAction<Workbook>) {
      if (!workbook) {
        return state;
      }

      if (!state) {
        return [workbook];
      }

      const index = state.findIndex((b) => b.id === workbook.id);
      if (index === -1) {
        state.push(workbook);
      } else {
        state[index] = workbook;
      }
    },
    saveWorkbookDone(state, { payload: workbook }: PayloadAction<Workbook>) {
      if (!state) {
        return [workbook];
      }
      const index = state.findIndex((b) => b.id === workbook.id);
      if (index > -1) {
        state[index] = workbook;
      } else {
        state.push(workbook);
      }
    },
  },
  extraReducers: (builder) => {
    builder.addCase(
      applyWorldUpdate.type,
      (state, { payload: { workbooks } }: PayloadAction<WorldUpdate>) => workbooks ?? state
    );
  },
});

const { saga, actions } = createSliceSaga({
  name,
  caseSagas: {
    *listWorkbooks() {
      yield callApi(listWorkbooksDone, 'Loading workbook list', () => new WorkbooksClient().list());
    },
    *getActiveWorkbook() {
      yield callApi(getActiveWorkbookDone, 'Loading active workbook', () => new WorkbooksClient().getActive());
    },
    *saveWorkbook({ payload: workbook }: PayloadAction<Partial<Workbook>>) {
      yield callApi(saveWorkbookDone, 'Saving workbook', () => new WorkbooksClient().save(workbook));
    },
    *removeWorkbook({ payload: id }: PayloadAction<string>) {
      yield callApi(applyWorldUpdate, 'Removing workbook', () => new WorkbooksClient().remove(id));
    },
    *shareWorkbook({ payload: { id, email } }: PayloadAction<{ id: string; email: string }>) {
      yield callApi(applyWorldUpdate, 'Sharing workbook', () => new WorkbooksClient().share(id, email));
    },
    *unshareWorkbook({ payload: { id, email } }: PayloadAction<{ id: string; email: string }>) {
      yield callApi(applyWorldUpdate, 'Removing access', () => new WorkbooksClient().unshare(id, email));
    },
    *leaveWorkbook({ payload: id }: PayloadAction<string>) {
      yield callApi(applyWorldUpdate, 'Leaving workbook', () => new WorkbooksClient().leave(id));
    },
  },
  sagaType: SagaType.TakeLatest,
});

const reducer = {
  workbooks: workbooksReducer,
};

function selectors<Store extends { workbooks: typeof initialState }>() {
  return {
    workbooks: (store: Store) => store.workbooks,
  };
}

export default {
  actions,
  reducer,
  saga,
  selectors,
};
