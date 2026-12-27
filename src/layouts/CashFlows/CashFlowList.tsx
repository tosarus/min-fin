import React, { useState } from 'react';
import { Account, AccountType, CashFlow, getAssetAccountTypes, TransactionType } from '../../types';
import { fromCashFlow, TransactionEditor } from '../Contract';
import { CashFlowTable } from './CashFlowTable';

interface CashFlowListProps {
  account: Account;
}

export const CashFlowList = ({ account }: CashFlowListProps) => {
  const [editable, setEditable] = useState<Partial<CashFlow>>();
  const isAsset = getAssetAccountTypes().includes(account.type);

  const handleAdd = () => {
    if (isAsset) {
      setEditable({ account_id: account.id });
    } else if (account.type === AccountType.Income) {
      setEditable({ other_account_id: account.id, type: TransactionType.Income });
    } else {
      setEditable({ other_account_id: account.id, type: TransactionType.Expense });
    }
  };

  return (
    <>
      {editable && <TransactionEditor contract={fromCashFlow(editable)} onClose={() => setEditable(undefined)} />}
      <CashFlowTable account={account} onAdd={handleAdd} onEdit={setEditable} />
    </>
  );
};
