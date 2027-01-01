import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RemoveDialog } from '../../common';
import { Actions, Selectors } from '../../store';

/** Asks again when a bank, or the user who connected it, can't be removed because Plaid can't be told about it. */
export const StuckBankDialog = () => {
  const stuck = useSelector(Selectors.stuckBank);
  const dispatch = useDispatch();
  const close = () => dispatch(Actions.closeStuckBank());

  return (
    <RemoveDialog
      actionText="Delete anyway"
      onCancel={close}
      onRemove={() => {
        close();
        if (stuck) {
          dispatch(stuck.retry);
        }
      }}
      open={!!stuck}
      title="The bank stays connected at Plaid">
      {stuck?.message}. Copy this before you delete it here, because it isn&apos;t shown again.
    </RemoveDialog>
  );
};
