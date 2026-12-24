import path from 'path';
import { config as dotenvConfig } from 'dotenv';
import { AuthConfig } from './auth';

export type Configuration = {
  isProd: boolean;
  admins: string[];
  auth: AuthConfig;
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
  helmet: {
    cspDirectives: { [x: string]: any };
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

  // Auth configuration
  const authDomain = process.env.AUTH0_DOMAIN || '';
  const authAudience = process.env.AUTH0_AUDIENCE || '';

  // admin list
  const adminList = (process.env.ADMIN_INIT_LIST || '').split(';');

  // web client root
  const clientRoot = '../build';

  // express helmet
  const helmetCspDirectives = {
    'connect-src': ["'self'", authDomain],
    'child-src': [authDomain],
    // Auth0 profile pictures come from gravatar or the identity provider (Google)
    'img-src': ["'self'", 'data:', 'https://s.gravatar.com', 'https://*.wp.com', 'https://lh3.googleusercontent.com'],
  };

  // express body parser
  const bodyParserJson = {
    type: ['application/json', 'application/csp-report'],
    limit: '5mb',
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

  return {
    isProd,
    admins: adminList,
    auth: { audience: authAudience, domain: authDomain },
    client: { root: clientRoot },
    server: { port, trustProxy: readTrustProxy() },
    morgan: { format: morganFormat },
    helmet: { cspDirectives: helmetCspDirectives },
    bodyParser: { json: bodyParserJson },
    pg: { database: pgDatabase, ssl: pgSsl },
    migrations: { enabled: migrationsEnabled, table: migrationsTable, folder: migrationsFolder },
    rateLimit: { windowMs: rateLimitWindowMs, limit: rateLimitLimit, standardHeaders: 'draft-8', legacyHeaders: false },
  };
};

export default createConfig;
