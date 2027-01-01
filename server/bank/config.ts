export type PlaidConfig = {
  url: string;
  /** Where banks return to after signing in, mostly on phones. Plaid's dashboard has to allow it. */
  redirectUri: string;
  clientId: string;
  secret: string;
};

export type BankConfig = {
  plaid: PlaidConfig;
  /** Encrypts the access tokens in the database. */
  encryptionSecret: string;
};
