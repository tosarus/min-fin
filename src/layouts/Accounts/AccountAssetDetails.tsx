import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Figures } from '../../common';
import { Selectors } from '../../store';
import { Account } from '../../types';
import { calculatePending, subtractAmount } from '../utils';
import { BankFigures } from './BankFigures';

export const AccountAssetDetails = ({ account }: { account: Account }) => {
  const cashFlows = useSelector(Selectors.currentCashFlows) ?? [];
  const pendingBalance = useMemo(() => calculatePending(cashFlows, account), [account, cashFlows]);

  return (
    <>
      <Figures
        items={[
          { label: 'Balance', amount: account.balance },
          { label: 'Posted', amount: subtractAmount(account.balance, pendingBalance) },
          { label: 'Pending', amount: pendingBalance },
        ]}
      />
      <BankFigures account={account} />
    </>
  );
};
