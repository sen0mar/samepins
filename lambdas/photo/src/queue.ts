import { SendMessageCommand, type SQSClient } from '@aws-sdk/client-sqs';
import type { PhotoReady } from '@samepins/shared';

/** Puts what we found out about a photo in the queue that the API reads. */
export const tellThrough = (client: SQSClient, queueUrl: string) => async (result: PhotoReady) => {
  await client.send(
    new SendMessageCommand({ QueueUrl: queueUrl, MessageBody: JSON.stringify(result) }),
  );
};
