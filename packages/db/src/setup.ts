import { bootstrapDatabase, type BootstrapOptions } from './bootstrap';
import { runMigrations } from './migrate';
import { ROLES } from './roles';

/** Bootstrap as the superuser, then migrate as the owner: a ready-to-use database. Safe to rerun. */
export async function setupDatabase(options: BootstrapOptions): Promise<void> {
  await bootstrapDatabase(options);

  const ownerUrl = new URL(options.superuserUrl);
  ownerUrl.username = ROLES.owner;
  ownerUrl.password = encodeURIComponent(options.passwords.owner);
  ownerUrl.pathname = `/${options.database}`;

  await runMigrations(ownerUrl.toString());
}
