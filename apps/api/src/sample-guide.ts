// Entry point of the sample guide's Job: `node dist/sample-guide.js` in the API image (deploy/ chart).
import './shared/log-crashes';
import { runSampleGuideJob } from './sample-guide-job';
import { runJob } from './shared/run-job';

await runJob('sample guide', runSampleGuideJob);
