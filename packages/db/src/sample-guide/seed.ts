import { DEFAULT_LANGUAGE } from '@samepins/shared';
import { and, desc, eq, sql } from 'drizzle-orm';
import pg from 'pg';
import { createDb, type Tx } from '../client';
import {
  guideDays,
  guides,
  guideStopPhotos,
  guideStops,
  guideVersions,
  legalTexts,
  photos,
  profiles,
  sellerAccounts,
  user,
} from '../schema';
import { SAMPLE_DAYS, SAMPLE_GUIDE, type SampleDay, type SampleStop } from './content';
import { SAMPLE_PHOTO_SIZE, SAMPLE_PHOTOS } from './photos';

// Fixed, so that a second run finds what the first one made.
const SELLER_ID = '019a0000-0000-7000-8000-000000000001';
const GUIDE_ID = '019a0000-0000-7000-8000-000000000002';
const VERSION_ID = '019a0000-0000-7000-8000-000000000003';

export interface SeedOptions {
  /** The seller's account in Stripe's test mode. Without one, nobody can buy the guide. */
  stripeAccountId: string | undefined;
}

/**
 * Puts the sample guide on sale (docs/database/operations.md "Seed data"), as the owner of the
 * tables. Safe to rerun: a guide that is already there stays as it is.
 */
export async function seedSampleGuide(
  ownerUrl: string,
  { stripeAccountId }: SeedOptions,
): Promise<void> {
  const client = new pg.Client({ connectionString: ownerUrl });
  await client.connect();

  try {
    await createDb(client).transaction(async (tx) => {
      const isNew = await addSeller(tx);

      if (isNew) await addGuide(tx);
      if (stripeAccountId) await linkStripeAccount(tx, stripeAccountId);
    });
  } finally {
    await client.end();
  }
}

/** An account of ours that nobody can sign in to. False when it already exists. */
async function addSeller(tx: Tx): Promise<boolean> {
  const added = await tx
    .insert(user)
    .values({
      id: SELLER_ID,
      name: 'Samepins',
      email: 'sample-seller@samepins.invalid',
      // Accounts that never proved their address are deleted after 7 days.
      emailVerified: true,
    })
    .onConflictDoNothing({ target: user.id })
    .returning({ id: user.id });

  if (added.length === 0) return false;

  await tx.insert(profiles).values({
    userId: SELLER_ID,
    handle: 'samepins',
    displayName: 'Samepins',
    minAgeConfirmedAt: new Date(),
  });

  return true;
}

/** Everything goes in as a draft: a published version can't change any more. */
async function addGuide(tx: Tx): Promise<void> {
  const { code, language, priceCents } = SAMPLE_GUIDE;
  const now = new Date();

  await tx.insert(photos).values(
    Object.values(SAMPLE_PHOTOS).map((photo) => ({
      ...photo,
      ...SAMPLE_PHOTO_SIZE,
      ownerId: SELLER_ID,
      purpose: 'guide' as const,
      status: 'ready' as const,
      readyAt: now,
    })),
  );
  await tx
    .insert(guides)
    .values({ id: GUIDE_ID, code, sellerId: SELLER_ID, isDemo: false, language, priceCents });
  await addVersion(tx);

  for (const [index, day] of SAMPLE_DAYS.entries()) await addDay(tx, day, index + 1);

  await tx
    .update(guideVersions)
    .set({ state: 'published', publishedAt: now })
    .where(eq(guideVersions.id, VERSION_ID));
  await tx
    .update(guides)
    .set({ status: 'published', currentVersionId: VERSION_ID, publishedAt: now })
    .where(eq(guides.id, GUIDE_ID));
}

async function addVersion(tx: Tx): Promise<void> {
  const { title, summary, generalTips, budgetTips, travelMonth, travelYear } = SAMPLE_GUIDE;

  await tx.insert(guideVersions).values({
    id: VERSION_ID,
    guideId: GUIDE_ID,
    sellerId: SELLER_ID,
    number: 1,
    title,
    summary,
    generalTips,
    budgetTips,
    travelMonth,
    travelYear,
    coverPhotoId: SAMPLE_PHOTOS[SAMPLE_GUIDE.coverPhoto].id,
    countries: [...SAMPLE_GUIDE.countries],
    styles: [...SAMPLE_GUIDE.styles],
    lengthDays: SAMPLE_DAYS.length,
    budgetAmountMinor: SAMPLE_GUIDE.budgetEurCents,
    budgetCurrency: 'EUR',
    budgetEurCents: SAMPLE_GUIDE.budgetEurCents,
  });
}

async function addDay(tx: Tx, { title, stops }: SampleDay, dayNumber: number): Promise<void> {
  const [day] = await tx
    .insert(guideDays)
    .values({ versionId: VERSION_ID, dayNumber, title })
    .returning({ id: guideDays.id });

  if (!day) throw new Error('the day was not added');

  for (const [index, stop] of stops.entries()) {
    await addStop(tx, stop, { dayId: day.id, position: index + 1, dayNumber });
  }
}

interface StopPlace {
  dayId: string;
  position: number;
  dayNumber: number;
}

async function addStop(tx: Tx, stop: SampleStop, place: StopPlace): Promise<void> {
  const { photo, priceCents, isPreview, ...rest } = stop;
  const price = priceCents !== undefined && {
    priceAmountMinor: priceCents,
    priceCurrency: 'EUR' as const,
    priceEurCents: priceCents,
  };

  const [added] = await tx
    .insert(guideStops)
    .values({
      ...rest,
      ...price,
      versionId: VERSION_ID,
      sellerId: SELLER_ID,
      dayId: place.dayId,
      position: place.position,
      country: 'PT',
      // One free stop per day, in the order of the days.
      previewPosition: isPreview ? place.dayNumber : null,
    })
    .returning({ id: guideStops.id });

  if (!added || !photo) return;

  await tx.insert(guideStopPhotos).values({
    stopId: added.id,
    sellerId: SELLER_ID,
    photoId: SAMPLE_PHOTOS[photo].id,
    position: 1,
  });
}

/** Test mode only. What Stripe says later about this account stays (the webhook). */
async function linkStripeAccount(tx: Tx, stripeAccountId: string): Promise<void> {
  const [agreement] = await tx
    .select({ id: legalTexts.id })
    .from(legalTexts)
    .where(and(eq(legalTexts.kind, 'seller_agreement'), eq(legalTexts.locale, DEFAULT_LANGUAGE)))
    .orderBy(desc(legalTexts.version))
    .limit(1);

  if (!agreement) throw new Error('there is no seller agreement');

  const atStripe = {
    stripeAccountId,
    onboardingStatus: 'complete' as const,
    chargesEnabled: true,
    payoutsEnabled: true,
  };

  await tx
    .insert(sellerAccounts)
    .values({
      ...atStripe,
      userId: SELLER_ID,
      livemode: false,
      sellerType: 'private',
      country: 'FR',
      agreementTextId: agreement.id,
      agreementAcceptedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [sellerAccounts.userId, sellerAccounts.livemode],
      set: atStripe,
      // Not after a disconnection, which empties it: that account left us.
      setWhere: sql`${sellerAccounts.stripeAccountId} <> excluded.stripe_account_id`,
    });
}
