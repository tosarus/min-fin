import { BankConfig } from './config';
import { decrypt, encrypt } from './encryption';
import { Plaid } from './plaid';

export * from './config';
export * from './convert';
export * from './merge';
export * from './plaid';

const createBank = ({ plaid, encryptionSecret }: BankConfig) => ({
  plaid: new Plaid(plaid),
  encrypt: (id: string, text: string) => encrypt(encryptionSecret, id, text),
  decrypt: (id: string, encrypted: string) => decrypt(encryptionSecret, id, encrypted),
});

let _bank: ReturnType<typeof createBank> | undefined;

export const setupBank = (config?: BankConfig) => {
  _bank = config && createBank(config);
};

/** Returns undefined when bank sync isn't set up on this server. */
export const getBank = () => _bank;
