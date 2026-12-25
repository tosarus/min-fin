import { put, call } from 'redux-saga/effects';
import { Actions } from './slices';

export function* callApi(action: (param: any) => any, message: string, caller: () => any): any {
  yield put(Actions.beginAjaxCall(message));
  try {
    const retVal = yield call(caller);
    yield put(action(retVal));
  } catch (error) {
    yield put(Actions.reportError(`${message}: ${error}`, 5000));
  } finally {
    yield put(Actions.stopAjaxCall(message));
  }
}
