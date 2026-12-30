import { defineConfig } from 'drizzle-kit';

// `pnpm db:generate` turns schema changes into a SQL migration to review (skill db-migration).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './migrations',
  schemaFilter: ['app', 'auth', 'rate_limit'],
  // `displayName` here is `display_name` in the database: createDb() in src/ does the same.
  casing: 'snake_case',
});
