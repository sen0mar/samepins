// Entry point of the page-clearing Job: `node dist/clear-pages.js` in the API image (deploy/ chart).
import './shared/log-crashes';
import { runClearPagesJob } from './clear-pages-job';
import { runJob } from './shared/run-job';

await runJob('page clearing', runClearPagesJob);
