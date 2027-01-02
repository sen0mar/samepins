// Entry point of the CronJobs: `node dist/cli.js <job>` in the API image (deploy/ chart).
import './shared/log-crashes';
import { jobNamed } from './jobs';
import { runJob } from './shared/run-job';

const name = process.argv[2] ?? '';

await runJob(name || 'a job without a name', jobNamed(name));
