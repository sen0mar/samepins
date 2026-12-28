// Entry point: `pnpm dev` locally, `node dist/server.js` in the container.
import './shared/log-crashes';
import { loadConfig } from './shared/config';
import { startApi } from './start';

const api = await startApi(loadConfig(process.env));

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    void api.stop().then(() => process.exit(0));
  });
}
