import { z } from 'zod';
import { ownerUrlOf } from '../setup';
import { SAMPLE_GUIDE } from './content';
import { seedSampleGuide } from './seed';

const envSchema = z.object({
  DATABASE_SUPERUSER_URL: z.url(),
  DATABASE_NAME: z.string().min(1),
  RTI_OWNER_PASSWORD: z.string().min(1),
  SAMPLE_SELLER_STRIPE_ACCOUNT: z.string().startsWith('acct_').optional(),
});

/** Adds the sample guide to the database that `pnpm db:setup` made, and says where to find it. */
export async function runSeedCommand(env: Record<string, string | undefined>): Promise<string> {
  const settings = envSchema.parse(env);
  const { DATABASE_SUPERUSER_URL, DATABASE_NAME, RTI_OWNER_PASSWORD } = settings;

  await seedSampleGuide(ownerUrlOf(DATABASE_SUPERUSER_URL, DATABASE_NAME, RTI_OWNER_PASSWORD), {
    stripeAccountId: settings.SAMPLE_SELLER_STRIPE_ACCOUNT,
  });

  return `the sample guide is at http://localhost:5173/g/${SAMPLE_GUIDE.code}`;
}
