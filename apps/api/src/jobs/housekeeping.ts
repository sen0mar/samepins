import { createJobQueue } from '../modules/notifications';
import { createCleanUp } from '../modules/photos';
import { withDatabase } from './with-database';

/** Every hour: deletes what we promise not to keep. Only photos so far (the rest: build step 8.3). */
export const keepHouse = withDatabase(async ({ db, databaseUrl, logger }) => {
  const jobs = createJobQueue({ databaseUrl, logger });
  await jobs.start();

  try {
    await createCleanUp({ db, sendJob: jobs.send, logger })();
  } finally {
    await jobs.stop();
  }
});
