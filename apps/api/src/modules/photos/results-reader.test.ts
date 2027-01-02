import { captureLines } from '@samepins/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import type { PhotoMessage, PhotoQueue } from '../../integrations/photos';
import { createLogger } from '../../shared/logger';
import { createResultsReader, type ResultsReader } from './results-reader';

type Receive = PhotoQueue['receive'];

let reader: ResultsReader | undefined;

afterEach(async () => {
  await reader?.stop();
});

/** Waits like SQS does, until it is told to stop. */
const nothingMore: Receive = (signal) =>
  new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => {
      reject(new Error('aborted'));
    });
  });

const message = (body: string) => ({
  body,
  done: vi.fn<PhotoMessage['done']>().mockResolvedValue(),
});

function start(receive: Receive, readResult: (body: string) => Promise<void>) {
  const log = captureLines();
  reader = createResultsReader({
    queue: { receive },
    readResult,
    logger: createLogger('info', log.stream),
    pauseMs: 1,
  });

  return log;
}

it('reads each message, and takes it out of the queue only once it is written down', async () => {
  const [good, bad] = [message('good'), message('bad')];
  const readResult = vi.fn((body: string) =>
    body === 'bad' ? Promise.reject(new Error('no sense')) : Promise.resolve(),
  );
  const receive = vi.fn(nothingMore).mockResolvedValueOnce([bad, good]);

  const log = start(receive, readResult);

  await vi.waitFor(() => {
    expect(good.done).toHaveBeenCalledTimes(1);
  });
  expect(bad.done).not.toHaveBeenCalled();
  expect(JSON.stringify(log.lines)).toContain('a photo message could not be read');
});

it('goes on after the queue had a problem', async () => {
  const late = message('late');
  const receive = vi
    .fn(nothingMore)
    .mockRejectedValueOnce(new Error('no queue'))
    .mockResolvedValueOnce([late]);

  const log = start(receive, () => Promise.resolve());

  await vi.waitFor(() => {
    expect(late.done).toHaveBeenCalled();
  });
  expect(JSON.stringify(log.lines)).toContain('the photo queue has a problem');
});

it('finishes the message it is reading before it stops, and says nothing of it', async () => {
  const slow = message('slow');
  let finish: () => void = () => undefined;
  const receive = vi.fn(nothingMore).mockResolvedValueOnce([slow]);
  const readResult = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );

  const log = start(receive, readResult);
  await vi.waitFor(() => {
    expect(readResult).toHaveBeenCalled();
  });
  const stopped = reader?.stop();
  finish();
  await stopped;

  expect(slow.done).toHaveBeenCalled();
  expect(log.lines).toEqual([]);
});
