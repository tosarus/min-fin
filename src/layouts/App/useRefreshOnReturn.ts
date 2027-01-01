import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAppInfo } from '../../common';
import { Actions, Selectors } from '../../store';

const MIN_AGE_MS = 60 * 1000;

/** Loads a shared workbook again when somebody returns to the app, because others may have changed it meanwhile. */
export const useRefreshOnReturn = () => {
  const dispatch = useDispatch();
  const profile = useSelector(Selectors.profile);
  const workbook = useSelector(Selectors.activeWorkbook);
  const { bankSync } = useAppInfo();
  const workbookId = workbook?.id;
  const isShared = !!workbook && (workbook.owner !== profile?.email || workbook.users.length > 0);

  useEffect(() => {
    if (!isShared) {
      return;
    }
    let loadedAt = Date.now();
    const handleChange = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt > MIN_AGE_MS) {
        loadedAt = Date.now();
        dispatch(Actions.reloadWorld());
        if (bankSync && workbookId) {
          dispatch(Actions.loadConnections(workbookId));
        }
      }
    };
    document.addEventListener('visibilitychange', handleChange);
    return () => document.removeEventListener('visibilitychange', handleChange);
  }, [bankSync, dispatch, isShared, workbookId]);
};
