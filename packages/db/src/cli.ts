// `pnpm db:setup`: creates the local database for `pnpm dev` (settings from the root .env).
// On the server: infra/platform/set-up-database.sh. With --empty, no tables: ready for a restore.
import { z } from 'zod';
import { bootstrapDatabase } from './bootstrap';
import { setupDatabase } from './setup';

const env = z
  .object({
    DATABASE_SUPERUSER_URL: z.url(),
    DATABASE_NAME: z.string().min(1),
    RTI_OWNER_PASSWORD: z.string().min(1),
    RTI_APP_PASSWORD: z.string().min(1),
    RTI_BACKUP_PASSWORD: z.string().min(1),
  })
  .parse(process.env);

const [option] = z.tuple([z.literal('--empty').optional()]).parse(process.argv.slice(2));
const prepare = option === '--empty' ? bootstrapDatabase : setupDatabase;

await prepare({
  superuserUrl: env.DATABASE_SUPERUSER_URL,
  database: env.DATABASE_NAME,
  passwords: {
    owner: env.RTI_OWNER_PASSWORD,
    app: env.RTI_APP_PASSWORD,
    backup: env.RTI_BACKUP_PASSWORD,
  },
});

console.log(
  option === '--empty'
    ? `database "${env.DATABASE_NAME}" has its roles and no tables: ready for a restore`
    : `database "${env.DATABASE_NAME}" is set up and migrated`,
);
