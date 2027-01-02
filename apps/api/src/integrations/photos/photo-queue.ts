import { DeleteMessageCommand, ReceiveMessageCommand, SQSClient } from '@aws-sdk/client-sqs';

/** The longest SQS lets us wait for a message: the longer, the fewer requests we pay for. */
const WAIT_SECONDS = 20;

export interface PhotoMessage {
  body: string;
  /** Takes it out of the queue. Without this it comes back, to us or to the other pod. */
  done: () => Promise<void>;
}

/** What the photo Lambda says, in the order it arrives. */
export interface PhotoQueue {
  /** Waits for messages, 20 seconds at most. */
  receive: (signal: AbortSignal) => Promise<PhotoMessage[]>;
}

export interface PhotoQueueSettings {
  url: string;
  client: SQSClient;
}

export function createPhotoQueue({ url, client }: PhotoQueueSettings): PhotoQueue {
  const done = async (ReceiptHandle: string | undefined) => {
    await client.send(new DeleteMessageCommand({ QueueUrl: url, ReceiptHandle }));
  };

  return {
    receive: async (signal) => {
      const { Messages = [] } = await client.send(
        new ReceiveMessageCommand({
          QueueUrl: url,
          MaxNumberOfMessages: 10,
          WaitTimeSeconds: WAIT_SECONDS,
        }),
        { abortSignal: signal },
      );

      return Messages.map(({ Body = '', ReceiptHandle }) => ({
        body: Body,
        done: () => done(ReceiptHandle),
      }));
    },
  };
}
