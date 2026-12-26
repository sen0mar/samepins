import { z } from 'zod';
import { bootstrapDatabase } from './bootstrap';
import { setupDatabase } from './setup';

type Env = Record<string, string | undefined>;

const envSchema = z.object({
  DATABASE_SUPERUSER_URL: z.url(),
  DATABASE_NAME: z.string().min(1),
  RTI_OWNER_PASSWORD: z.string().min(1),
  RTI_APP_PASSWORD: z.string().min(1),
  RTI_BACKUP_PASSWORD: z.string().min(1),
});

const optionsSchema = z.array(z.literal('--empty')).max(1);

/**
 * Creates the database, its roles and its tables, and says so. With `--empty` it stops before the
 * tables: ready for a restore (infra/README.md "Restore the database").
 */
export async function runSetupCommand(env: Env, options: string[]): Promise<string> {
  const settings = envSchema.parse(env);
  const isEmpty = optionsSchema.parse(options).length > 0;
  const prepare = isEmpty ? bootstrapDatabase : setupDatabase;

  await prepare({
    superuserUrl: settings.DATABASE_SUPERUSER_URL,
    database: settings.DATABASE_NAME,
    passwords: {
      owner: settings.RTI_OWNER_PASSWORD,
      app: settings.RTI_APP_PASSWORD,
      backup: settings.RTI_BACKUP_PASSWORD,
    },
  });

  return isEmpty
    ? `database "${settings.DATABASE_NAME}" has its roles and no tables: ready for a restore`
    : `database "${settings.DATABASE_NAME}" is set up and migrated`;
}
