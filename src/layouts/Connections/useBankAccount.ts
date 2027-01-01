import { useSelector } from 'react-redux';
import { Selectors } from '../../store';

/** Finds the account at the bank that belongs to an account in Min Fin, if it's synced. */
export const useBankAccount = (accountId: string) => {
  const connections = useSelector(Selectors.currentConnections) ?? [];
  for (const connection of connections) {
    const bankAccount = connection.accounts.find((account) => account.account_id === accountId);
    if (bankAccount) {
      return { bankAccount, connection };
    }
  }
  return undefined;
};
