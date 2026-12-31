import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { seedSampleGuide } from '@samepins/db';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import type { Logger } from 'pino';
import { z } from 'zod';
import { parseEnv, postgresUrl, type Env } from './shared/config';

const jobEnvSchema = z.object({
  DATABASE_OWNER_URL: postgresUrl,
  /** Where CloudFront finds photos. Without one, only the guide itself is added. */
  PHOTOS_BUCKET: z.string().min(1).optional(),
  /** Where the image keeps the pictures (apps/api/Dockerfile). */
  SAMPLE_PHOTOS_FOLDER: z.string().default('sample-photos'),
  SAMPLE_SELLER_STRIPE_ACCOUNT: z.string().startsWith('acct_').optional(),
});

const CONTENT_TYPES: Record<string, string> = { '.webp': 'image/webp', '.jpg': 'image/jpeg' };

/** A photo's files never change, so a browser that has one needn't ask again. */
const KEEP_FOR_A_YEAR = 'public, max-age=31536000, immutable';

/** Copies `<photo id>/<size>` files to where CloudFront looks for them. Safe to rerun. */
export async function uploadPhotos(
  client: S3Client,
  { bucket, folder }: { bucket: string; folder: string },
): Promise<number> {
  const entries = await readdir(folder, { recursive: true });
  const files = entries.filter((entry) => CONTENT_TYPES[extname(entry)]);

  for (const file of files) {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: `photos/${file}`,
        Body: await readFile(join(folder, file)),
        ContentType: CONTENT_TYPES[extname(file)],
        CacheControl: KEEP_FOR_A_YEAR,
      }),
    );
  }

  return files.length;
}

/**
 * The Helm Job after an install or an upgrade: puts the sample guide on sale, with its pictures
 * (docs/database/operations.md "Seed data"). Goes away when real guides are there (build step 9.6).
 */
export async function runSampleGuideJob(env: Env, logger: Logger): Promise<void> {
  const settings = parseEnv(jobEnvSchema, env);

  const { PHOTOS_BUCKET: bucket, SAMPLE_PHOTOS_FOLDER: folder } = settings;
  if (bucket) {
    const uploaded = await uploadPhotos(new S3Client(), { bucket, folder });
    logger.info({ files: uploaded }, 'pictures uploaded');
  }

  await seedSampleGuide(settings.DATABASE_OWNER_URL, {
    stripeAccountId: settings.SAMPLE_SELLER_STRIPE_ACCOUNT,
  });
  logger.info('the sample guide is on sale');
}
