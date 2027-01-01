import { BankAccount } from '../../types';

/** The name at the bank with the last digits of the number. */
export const getBankAccountName = ({ mask, name }: BankAccount) => (mask ? `${name} ··${mask}` : name);
