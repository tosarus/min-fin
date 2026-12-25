export type AuthConfig = {
  /** Where people open the app, e.g. https://min-fin.example.com, without a slash at the end. */
  appUrl: string;
  clientId: string;
  clientSecret: string;
  sessionSecret: string;
};
