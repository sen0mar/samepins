// Entry point of the smoke test: `node dist/smoke-test.js` in the API image (deploy/ chart).
import './shared/log-crashes';
import { runJob } from './shared/run-job';
import { runSmokeTestJob } from './smoke-test-job';

await runJob('smoke test', runSmokeTestJob);
