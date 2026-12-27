import React, { useState } from 'react';
import { Transaction } from '../../types';
import { fromTransaction, TransactionEditor } from '../Contract';
import { TransactionTable } from './TransactionTable';

export const TransactionList = () => {
  const [editable, setEditable] = useState<Partial<Transaction>>();

  return (
    <>
      {editable && <TransactionEditor contract={fromTransaction(editable)} onClose={() => setEditable(undefined)} />}
      <TransactionTable onAdd={() => setEditable({})} onEdit={setEditable} />
    </>
  );
};
