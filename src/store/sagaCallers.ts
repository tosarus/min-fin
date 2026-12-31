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

let lastSave: Promise<unknown> = Promise.resolve();

/**
 * Sends a change after the answer to the one before it. Otherwise the server could take them in another order,
 * and an older balance would replace a newer one.
 */
export function* callSave<T>(action: (param: any) => any, message: string, save: () => Promise<T>): any {
  yield callApi(action, message, () => {
    const answer = lastSave.then(save);
    lastSave = answer.catch(() => {});
    return answer;
  });
}
