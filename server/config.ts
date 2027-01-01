import path from 'path';
import { config as dotenvConfig } from 'dotenv';
import { MAX_IMPORT_SIZE } from '@shared/calcs';
import { BANK_SIGN_IN_PATH } from '@shared/types';
import { AuthConfig } from './auth';
import { BankConfig } from './bank/config';

export type Configuration = {
  isProd: boolean;
  admins: string[];
  auth: AuthConfig;
  /** Not set when bank sync isn't set up. */
  bank?: BankConfig;
  client: {
    root: string;
  };
  server: {
    port: number;
    trustProxy: number;
  };
  morgan: {
    format: string;
  };
  bodyParser: {
    json: { [x: string]: any };
  };
  pg: {
    database: string;
    ssl: boolean;
  };
  migrations: {
    enabled: boolean;
    table: string;
    folder: string;
  };
  rateLimit: {
    windowMs: number;
    limit: number;
    [x: string]: any;
  };
};

// How many proxies the host puts in front of the app. Rate limiting needs the right
// number to see the address of the visitor instead of the address of a proxy.
const readTrustProxy = () => {
  const count = Number(process.env.TRUST_PROXY || 1);
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`TRUST_PROXY should be the number of proxies, but is "${process.env.TRUST_PROXY}"`);
  }
  return count;
};

const readRequired = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not set, see Authentication in README.md`);
  }
  return value;
};

const MIN_SECRET_LENGTH = 32;

// URL also parses 'localhost:3000', as the scheme 'localhost:' with the origin 'null'
const isWebAddress = (value: string) => URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol);

const readAuth = (isProd: boolean): AuthConfig => {
  // Render sets RENDER_EXTERNAL_URL, so APP_URL is only needed with an own domain
  const appUrl = process.env.APP_URL?.trim() || process.env.RENDER_EXTERNAL_URL;
  if (!appUrl && isProd) {
    throw new Error('APP_URL is not set, see Authentication in README.md');
  }
  if (appUrl && !isWebAddress(appUrl)) {
    throw new Error(`APP_URL should be a full address like https://min-fin.example.com, but is "${appUrl}"`);
  }
  const sessionSecret = readRequired('SESSION_SECRET');
  if (sessionSecret.length < MIN_SECRET_LENGTH) {
    throw new Error(`SESSION_SECRET should have at least ${MIN_SECRET_LENGTH} characters`);
  }
  return {
    appUrl: new URL(appUrl || 'http://localhost:3000').origin,
    clientId: readRequired('GOOGLE_CLIENT_ID'),
    clientSecret: readRequired('GOOGLE_CLIENT_SECRET'),
    sessionSecret,
  };
};

const PLAID_URLS: Record<string, string> = {
  sandbox: 'https://sandbox.plaid.com',
  production: 'https://production.plaid.com',
};

// Bank sync is optional. Real banks are only used with PLAID_ENV=production, because each one uses up a connection.
const readBank = (appUrl: string): BankConfig | undefined => {
  const environment = process.env.PLAID_ENV?.trim() || 'sandbox';
  const url = PLAID_URLS[environment];
  if (!url) {
    throw new Error(`PLAID_ENV should be sandbox or production, but is "${environment}"`);
  }
  const clientId = process.env.PLAID_CLIENT_ID?.trim();
  const secret = process.env[`PLAID_SECRET_${environment.toUpperCase()}`]?.trim();
  const encryptionSecret = process.env.BANK_SECRET?.trim();
  if (!clientId || !secret || !encryptionSecret) {
    return undefined;
  }
  if (encryptionSecret.length < MIN_SECRET_LENGTH) {
    throw new Error(`BANK_SECRET should have at least ${MIN_SECRET_LENGTH} characters`);
  }
  return { plaid: { url, redirectUri: appUrl + BANK_SIGN_IN_PATH, clientId, secret }, encryptionSecret };
};

const createConfig = (): Configuration => {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    dotenvConfig();
  }

  // server
  const args = process.argv.slice(2);
  const port = Number.parseInt(process.env.PORT || (args.length > 0 ? args[0] : '3000'));

  // express morgan, LOG_FORMAT takes a morgan format such as ':remote-addr :method :url :status'
  const morganFormat = process.env.LOG_FORMAT || (isProd ? 'tiny' : 'dev');

  // admin list
  const adminList = (process.env.ADMIN_INIT_LIST || '').split(';');

  // web client root
  const clientRoot = '../build';

  // express body parser
  const bodyParserJson = {
    type: ['application/json', 'application/csp-report'],
    limit: MAX_IMPORT_SIZE,
  };

  // postgres
  const pgDatabase = process.env.DATABASE_URL || '';
  const pgSsl = isProd || process.env.DATABASE_SSL === '1';

  // migrations run on startup unless RUN_MIGRATIONS=skip (e.g. local dev against a shared db)
  const migrationsEnabled = process.env.RUN_MIGRATIONS !== 'skip';
  const migrationsTable = 'pgmigrations';
  const migrationsFolder = path.resolve(__dirname, 'database/migrations');

  const rateLimitWindowMs = 15 * 60 * 1000; // 15 minutes
  const rateLimitLimit = 100; // 100 requests per windowMs

  const auth = readAuth(isProd);
  return {
    isProd,
    admins: adminList,
    auth,
    bank: readBank(auth.appUrl),
    client: { root: clientRoot },
    server: { port, trustProxy: readTrustProxy() },
    morgan: { format: morganFormat },
    bodyParser: { json: bodyParserJson },
    pg: { database: pgDatabase, ssl: pgSsl },
    migrations: { enabled: migrationsEnabled, table: migrationsTable, folder: migrationsFolder },
    rateLimit: { windowMs: rateLimitWindowMs, limit: rateLimitLimit, standardHeaders: 'draft-8', legacyHeaders: false },
  };
};

export default createConfig;
