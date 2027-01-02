import { CreateQueueCommand, SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { LOCAL_KEYS, startQueues, type LocalService } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createPhotoQueue } from './photo-queue';

let service: LocalService;
let client: SQSClient;

beforeAll(async () => {
  service = await startQueues();
  client = new SQSClient({
    endpoint: service.endpoint,
    region: 'eu-west-1',
    credentials: LOCAL_KEYS,
  });
});

afterAll(async () => {
  await service.stop();
});

/** A queue where a message that nobody finished comes back at once. */
async function newQueue() {
  const { QueueUrl: url = '' } = await client.send(
    new CreateQueueCommand({ QueueName: randomUUID(), Attributes: { VisibilityTimeout: '0' } }),
  );

  return { url, queue: createPhotoQueue({ url, client }) };
}

it('hands over a message until someone says it is done', async () => {
  const { url, queue } = await newQueue();
  await client.send(new SendMessageCommand({ QueueUrl: url, MessageBody: 'hello' }));
  const { signal } = new AbortController();

  await queue.receive(signal);
  const [message] = await queue.receive(signal);
  expect(message?.body).toBe('hello');
  await message?.done();

  const nothing = await Promise.race([
    queue.receive(signal),
    new Promise((resolve) => setTimeout(resolve, 500, 'still waiting')),
  ]);
  expect(nothing).toBe('still waiting');
});

it('stops waiting when it is told to', async () => {
  const { queue } = await newQueue();
  const stop = new AbortController();

  const waiting = queue.receive(stop.signal);
  stop.abort();

  await expect(waiting).rejects.toThrow(/abort/i);
});
