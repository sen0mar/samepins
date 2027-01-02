import {
  BucketAlreadyOwnedByYou,
  CreateBucketCommand,
  ListObjectsV2Command,
  PutBucketPolicyCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { CreateQueueCommand, type SQSClient } from '@aws-sdk/client-sqs';
import { photoOriginalKey } from '@samepins/shared';

interface LocalAws {
  s3: S3Client;
  sqs: SQSClient;
  bucket: string;
  queueUrl: string;
}

/** Makes what Terraform makes on AWS. Nothing happens if it is there. */
export async function prepare({ s3, sqs, bucket, queueUrl }: LocalAws): Promise<void> {
  try {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  } catch (error) {
    if (!(error instanceof BucketAlreadyOwnedByYou)) throw error;
  }

  // No CloudFront here, so anyone on this laptop may open a cleaned photo. Never one as it was sent.
  const Policy = JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: '*',
        Action: 's3:GetObject',
        Resource: `arn:aws:s3:::${bucket}/photos/*`,
      },
    ],
  });
  await s3.send(new PutBucketPolicyCommand({ Bucket: bucket, Policy }));

  await sqs.send(new CreateQueueCommand({ QueueName: queueUrl.split('/').at(-1) }));
}

/** Like AWS, which tries a photo 3 times. */
const MAX_TRIES = 3;

interface Cleaning {
  s3: S3Client;
  bucket: string;
  handler: (event: unknown) => Promise<void>;
}

/** Each call cleans the photos that have arrived, and says how it went. On AWS, S3 calls the Lambda. */
export function cleanArrivals({ s3, bucket, handler }: Cleaning): () => Promise<string[]> {
  const tries = new Map<string, number>();

  const clean = async (key: string) => {
    try {
      await handler({ Records: [{ s3: { object: { key } } }] });

      return `${key} is done`;
    } catch (error) {
      tries.set(key, (tries.get(key) ?? 0) + 1);

      return `${key} failed: ${String(error)}`;
    }
  };

  return async () => {
    const { Contents = [] } = await s3.send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: photoOriginalKey('') }),
    );
    const waiting = Contents.flatMap(({ Key }) => (Key ? [Key] : [])).filter(
      (key) => (tries.get(key) ?? 0) < MAX_TRIES,
    );

    return Promise.all(waiting.map(clean));
  };
}
