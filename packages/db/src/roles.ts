/** The database roles (docs/database/overview.md "DB roles"). */
export const ROLES = {
  /** Owns every object and runs the migrations. */
  owner: 'rti_owner',
  /** The API and jobs: reads and writes data, never changes the structure. */
  app: 'rti_app',
  /** Nightly dumps: reads everything, writes nothing. */
  backup: 'rti_backup',
} as const;

export type RoleKey = keyof typeof ROLES;
