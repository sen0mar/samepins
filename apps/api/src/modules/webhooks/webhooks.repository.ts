import { stripeEvents, type Db, type Tx } from '@samepins/db';
import { eq } from 'drizzle-orm';
import type { StripeEvent } from '../../integrations/stripe';

export interface WebhooksRepository {
  isKnown: (eventId: string) => Promise<boolean>;
  /** Stores the event and runs `apply` in one transaction, or does nothing if it is there already. */
  once: (event: StripeEvent, apply: (tx: Tx) => Promise<void>) => Promise<void>;
}

export function createWebhooksRepository(db: Db): WebhooksRepository {
  return {
    isKnown: async (eventId) => {
      const rows = await db
        .select({ id: stripeEvents.id })
        .from(stripeEvents)
        .where(eq(stripeEvents.id, eventId));

      return rows.length > 0;
    },

    once: ({ id, type, accountId, livemode, createdAt }, apply) =>
      db.transaction(async (tx) => {
        const added = await tx
          .insert(stripeEvents)
          .values({ id, type, accountId, livemode, stripeCreatedAt: createdAt })
          .onConflictDoNothing()
          .returning({ id: stripeEvents.id });

        if (added.length > 0) await apply(tx);
      }),
  };
}
