import { testServer } from '@samepins/test-utils';
import pg from 'pg';
import { beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from './roles';
import { runSetupCommand } from './setup-command';

describe('runSetupCommand', () => {
  const server = testServer();
  let database: string;

  const env = () => ({
    DATABASE_SUPERUSER_URL: server.superuserUrl,
    DATABASE_NAME: database,
    RTI_OWNER_PASSWORD: server.password,
    RTI_APP_PASSWORD: server.password,
    RTI_BACKUP_PASSWORD: server.password,
  });

  /** Our own schemas: the first migration makes one. */
  async function hasTables(): Promise<boolean> {
    const client = new pg.Client({ connectionString: server.urlFor(ROLES.owner, database) });
    await client.connect();

    try {
      const { rows } = await client.query("SELECT 1 FROM pg_namespace WHERE nspname = 'drizzle'");

      return rows.length > 0;
    } finally {
      await client.end();
    }
  }

  beforeEach(() => {
    database = `test_setup_${String(Date.now())}`;
  });

  it('creates a database that is ready to use', async () => {
    const message = await runSetupCommand(env(), []);

    expect(message).toContain('set up and migrated');
    expect(await hasTables()).toBe(true);
    await server.dropDatabase(database);
  });

  it('stops before the tables with --empty: a restore brings its own', async () => {
    const message = await runSetupCommand(env(), ['--empty']);

    expect(message).toContain('ready for a restore');
    expect(await hasTables()).toBe(false);
    await server.dropDatabase(database);
  });

  it.each([[['--emty']], [['--empty', 'more']]])('refuses %j', async (options) => {
    await expect(runSetupCommand(env(), options)).rejects.toThrow(/invalid|too_big|too big/i);
  });

  it('refuses to start without its settings', async () => {
    await expect(runSetupCommand({}, [])).rejects.toThrow('DATABASE_SUPERUSER_URL');
  });
});
