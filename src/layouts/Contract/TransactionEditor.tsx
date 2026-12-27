import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Actions, Selectors } from '../../store';
import { Contract, fromContract } from './Contract';
import { ContractEditor } from './ContractEditor';

interface TransactionEditorProps {
  contract: Contract;
  onClose: () => void;
}

/** Edits a transaction and saves or removes it. */
export const TransactionEditor = ({ contract, onClose }: TransactionEditorProps) => {
  const accounts = useSelector(Selectors.currentAccounts) ?? [];
  const workbook = useSelector(Selectors.activeWorkbook);
  const dispatch = useDispatch();

  const handleSubmit = (contract: Contract) => {
    if (workbook) {
      dispatch(Actions.saveTransaction({ workbookId: workbook.id, trans: fromContract(accounts, contract) }));
    }
    onClose();
  };

  const handleRemove = (tranId?: string) => {
    if (workbook && tranId) {
      dispatch(Actions.removeTransaction({ workbookId: workbook.id, id: tranId }));
    }
    onClose();
  };

  return <ContractEditor contract={contract} onClose={onClose} onSubmit={handleSubmit} onRemove={handleRemove} />;
};
