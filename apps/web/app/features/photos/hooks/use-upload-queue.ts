import { useEffect, useState } from 'react';
import { UploadQueue, type UploadQueueOptions } from '../upload/upload-queue';

/**
 * One queue for a whole page, so that photos go on while the person works on something else there. It
 * keeps the options of the first render.
 */
export function useUploadQueue(options: UploadQueueOptions): UploadQueue {
  const [queue] = useState(() => new UploadQueue(options));

  useEffect(() => queue.start(), [queue]);

  return queue;
}
