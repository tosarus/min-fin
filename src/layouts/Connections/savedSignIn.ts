import { BankLink, NewBankConnection } from '../../types';

const KEY = 'bankSignIn';
/** Plaid's tokens don't work longer than this. */
const MAX_AGE_MS = 30 * 60 * 1000;

export interface SavedSignIn {
  workbookId: string;
  /** Empty for a new bank. */
  connectionId?: string;
  link: BankLink;
  /** Set once the sign-in is finished, until the server has saved it. */
  result?: NewBankConnection;
}

/**
 * Keeps a sign-in while the bank's page is open, and until it's saved. On a phone, the bank can return in another tab,
 * and a finished sign-in that gets lost would use up a connection.
 */
export const saveSignIn = (signIn: SavedSignIn) => {
  localStorage.setItem(KEY, JSON.stringify({ ...signIn, savedAt: Date.now() }));
};

export const clearSignIn = () => localStorage.removeItem(KEY);

export const readSignIn = (): SavedSignIn | undefined => {
  try {
    const { savedAt, ...signIn } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return Date.now() - savedAt < MAX_AGE_MS ? signIn : undefined;
  } catch {
    return undefined;
  }
};
