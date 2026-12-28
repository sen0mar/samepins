// Entry point of the bootstrap Job: `node dist/bootstrap.js` in the API image (deploy/ chart).
import './shared/log-crashes';
import { runBootstrapJob } from './bootstrap-job';
import { runJob } from './shared/run-job';

await runJob('bootstrap', runBootstrapJob);
