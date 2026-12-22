import { defineConfig } from 'drizzle-kit';

// `pnpm db:generate` turns schema changes into a SQL migration to review (skill db-migration).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './migrations',
  schemaFilter: ['app'],
});
