import pg from 'pg';
import { ROLES, type RoleKey } from './roles';

export interface BootstrapOptions {
  /** A superuser connection: roles and these extensions need one. */
  superuserUrl: string;
  /** The database to create (if missing) and prepare. */
  database: string;
  passwords: Record<RoleKey, string>;
}

// Extensions only a superuser may create. pg_trgm is "trusted", so a migration adds it.
const SUPERUSER_EXTENSIONS = ['postgis', 'pg_stat_statements'];

// Any fixed number: whoever holds this advisory lock is the only one bootstrapping this server.
const BOOTSTRAP_LOCK = 7_200_002;

/**
 * Prepares a database before the first migration, as the superuser, once per server
 * (and again on restore: docs/database/operations.md "Backups, restore, RDS"). Safe to rerun, and
 * to run twice at once: roles belong to the whole server, so the second run waits for the first.
 */
export async function bootstrapDatabase({
  superuserUrl,
  database,
  passwords,
}: BootstrapOptions): Promise<void> {
  await withClient(superuserUrl, async (client) => {
    // Postgres keeps such a lock per database: every caller must sign in to the same one
    // (`postgres`). Closing this connection releases it, so the extensions are made in here too.
    await client.query('SELECT pg_advisory_lock($1)', [BOOTSTRAP_LOCK]);

    await hidePasswords(client);
    await setOwnPassword(client, superuserUrl);
    await upsertRoles(client, passwords);
    await createDatabase(client, database);

    await withClient(urlWithDatabase(superuserUrl, database), createExtensions);
  });
}

/** Postgres would keep the statements below, passwords included, in its log and statistics. */
async function hidePasswords(client: pg.Client): Promise<void> {
  await client.query('SET log_min_duration_statement = -1');
  await client.query("SET log_min_error_statement = 'panic'");
  await client.query('SET pg_stat_statements.track_utility = off');
}

/**
 * Makes the superuser's password the one in its address. They differ when a restored disk is older
 * than the password; Postgres then still lets us in from its own pod (set-up-database.sh).
 */
async function setOwnPassword(client: pg.Client, superuserUrl: string): Promise<void> {
  const password = client.escapeLiteral(decodeURIComponent(new URL(superuserUrl).password));

  await client.query(`ALTER ROLE CURRENT_USER WITH PASSWORD ${password}`);
}

/** Creates each role, or resets its password if it exists; then the role settings. */
async function upsertRoles(client: pg.Client, passwords: Record<RoleKey, string>): Promise<void> {
  for (const key of Object.keys(ROLES) as RoleKey[]) {
    const role = client.escapeIdentifier(ROLES[key]);
    const password = client.escapeLiteral(passwords[key]);
    const { rowCount } = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [
      ROLES[key],
    ]);
    const verb = rowCount ? 'ALTER' : 'CREATE';

    await client.query(`${verb} ROLE ${role} WITH LOGIN PASSWORD ${password}`);
  }

  // docs/database/operations.md "Memory and config": jobs raise it with SET LOCAL.
  await client.query(`ALTER ROLE ${ROLES.app} SET statement_timeout = '5s'`);
  await client.query(`GRANT pg_read_all_data TO ${ROLES.backup}`);
}

async function createDatabase(client: pg.Client, database: string): Promise<void> {
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
    database,
  ]);

  if (!rowCount) {
    await client.query(`CREATE DATABASE ${client.escapeIdentifier(database)} OWNER ${ROLES.owner}`);
  }
}

async function createExtensions(client: pg.Client): Promise<void> {
  for (const extension of SUPERUSER_EXTENSIONS) {
    await client.query(`CREATE EXTENSION IF NOT EXISTS ${extension}`);
  }
}

function urlWithDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;

  return parsed.toString();
}

async function withClient(url: string, work: (client: pg.Client) => Promise<void>): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();

  try {
    await work(client);
  } finally {
    await client.end();
  }
}
