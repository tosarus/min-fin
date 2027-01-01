import React, { useState } from 'react';
import { useLeavePage } from '../../common';
import { Account } from '../../types';
import { CashFlowList } from '../CashFlows';
import { Links } from '../listViews';
import { AccountDetails } from './AccountDetails';
import { AccountEditor } from './AccountEditor';
import { BankTransactions } from './BankTransactions';

interface AccountPageProps {
  account: Account;
  onRemove: (account: Account) => void;
  onSubmit: (account: Partial<Account>) => void;
}

export const AccountPage = ({ account, onRemove, onSubmit }: AccountPageProps) => {
  const [editable, setEditable] = useState<Partial<Account>>();
  const leavePage = useLeavePage(Links.accounts());

  const handleClose = () => {
    setEditable(undefined);
  };

  const handleSubmit = (account: Partial<Account>) => {
    onSubmit(account);
    setEditable(undefined);
  };

  const handleRemove = () => {
    onRemove(account);
    leavePage();
  };

  return (
    <>
      {editable && (
        <AccountEditor account={editable} onClose={handleClose} onSubmit={handleSubmit} onRemove={handleRemove} />
      )}
      <AccountDetails account={account} onEdit={setEditable} />
      <BankTransactions account={account} />
      <CashFlowList account={account} />
    </>
  );
};
