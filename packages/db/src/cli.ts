// `pnpm db:setup`: creates the local database for `pnpm dev` (settings from the root .env).
// On the server: infra/platform/set-up-database.sh.
import { runSetupCommand } from './setup-command';

console.log(await runSetupCommand(process.env, process.argv.slice(2)));
