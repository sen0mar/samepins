import { bootstrapDatabase, type BootstrapOptions } from './bootstrap';
import { runMigrations } from './migrate';
import { ROLES } from './roles';

/** Bootstrap as the superuser, then migrate as the owner: a ready-to-use database. Safe to rerun. */
export async function setupDatabase(options: BootstrapOptions): Promise<void> {
  await bootstrapDatabase(options);

  await runMigrations(ownerUrlOf(options.superuserUrl, options.database, options.passwords.owner));
}

/** The same server, as the owner of our tables. */
export function ownerUrlOf(superuserUrl: string, database: string, password: string): string {
  const url = new URL(superuserUrl);
  url.username = ROLES.owner;
  url.password = encodeURIComponent(password);
  url.pathname = `/${database}`;

  return url.toString();
}
