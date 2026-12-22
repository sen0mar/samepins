// `pnpm db:setup`: creates the local database for `pnpm dev` (settings from the root .env).
import { z } from 'zod';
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

await setupDatabase({
  superuserUrl: env.DATABASE_SUPERUSER_URL,
  database: env.DATABASE_NAME,
  passwords: {
    owner: env.RTI_OWNER_PASSWORD,
    app: env.RTI_APP_PASSWORD,
    backup: env.RTI_BACKUP_PASSWORD,
  },
});

console.log(`database "${env.DATABASE_NAME}" is set up and migrated`);
