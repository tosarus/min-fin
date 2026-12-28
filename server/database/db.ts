import runMigrations from 'node-pg-migrate';
import { Pool } from 'pg';
import { Configuration } from '../config';

let _admins: string[] = [];
let _pool: Pool;

interface DbInfo {
  now: string;
  db: string;
}

export async function createDb(config: Configuration): Promise<string> {
  _admins = config.admins.map((email) => email.trim().toLowerCase());
  const dbConfig = {
    connectionString: config.pg.database,
    ssl: config.pg.ssl ? { rejectUnauthorized: false } : undefined,
  };

  if (config.migrations.enabled) {
    await runMigrations({
      databaseUrl: dbConfig,
      migrationsTable: config.migrations.table,
      dir: config.migrations.folder,
      checkOrder: true,
      direction: 'up',
      count: Infinity,
    });
  } else {
    console.log('RUN_MIGRATIONS=skip: startup migrations skipped');
  }

  _pool = new Pool(dbConfig);
  // Without these listeners a lost connection stops the whole server.
  // The pool drops such a connection by itself and opens a new one when needed.
  _pool.on('connect', (client) => {
    client.on('error', (err) => console.error(`Database connection lost: ${err.message}`));
  });
  // idle connections are reported here once more, already logged above
  _pool.on('error', () => {});
  const { rows } = await _pool.query<DbInfo>('select now() as now, current_database() as db');
  return `${rows[0].db} at ${rows[0].now}`;
}

export function getPool() {
  return _pool;
}

/** Tells if the user is an admin by the server's settings, see ADMIN_INIT_LIST. Other admins are marked in the database. */
export function isFixedAdmin(email: string) {
  return _admins.includes(email.toLowerCase());
}
