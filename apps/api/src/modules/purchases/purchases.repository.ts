import {
  guides,
  guideVersions,
  legalTexts,
  profiles,
  purchases,
  vatRates,
  type Db,
  type Tx,
} from '@samepins/db';
import { and, desc, eq, inArray, lte } from 'drizzle-orm';

export type NewPurchase = typeof purchases.$inferInsert & { id: string };
export type PurchaseRow = typeof purchases.$inferSelect;

/** A test purchase never counts once the money is real, and the other way round. */
export type PurchaseKey = Pick<PurchaseRow, 'buyerId' | 'guideId' | 'livemode'>;

/** What Stripe says about a payment that arrived. */
type Payment = Pick<PurchaseRow, 'stripePaymentIntentId' | 'stripeChargeId' | 'cardCountry'>;

export type PurchasesRepository = ReturnType<typeof createPurchasesRepository>;

export function createPurchasesRepository(db: Db) {
  return {
    /** The one purchase of a guide that counts: paid, or being paid. */
    findCurrent: async (key: PurchaseKey): Promise<PurchaseRow | undefined> => {
      const [row] = await db
        .select()
        .from(purchases)
        .where(
          and(
            eq(purchases.buyerId, key.buyerId),
            eq(purchases.guideId, key.guideId),
            eq(purchases.livemode, key.livemode),
            inArray(purchases.status, ['pending', 'paid', 'partially_refunded']),
          ),
        );

      return row;
    },

    findOwn: async (id: string, buyerId: string) => {
      const [row] = await db
        .select({ id: purchases.id, status: purchases.status })
        .from(purchases)
        .where(and(eq(purchases.id, id), eq(purchases.buyerId, buyerId)));

      return row;
    },

    /** False when it is there already, or another one of the same guide is. */
    insert: async (purchase: NewPurchase, connection: Db | Tx = db): Promise<boolean> => {
      const added = await connection
        .insert(purchases)
        .values(purchase)
        .onConflictDoNothing()
        .returning({ id: purchases.id });

      return added.length > 0;
    },

    ...paymentsIn(db),

    /** With what its receipt names. */
    findForReceipt: async (id: string) => {
      const [row] = await db
        .select({
          purchase: purchases,
          guideCode: guides.code,
          guideTitle: guideVersions.title,
          sellerName: profiles.displayName,
          waiver: { text: legalTexts.body, language: legalTexts.locale },
        })
        .from(purchases)
        .innerJoin(guides, eq(guides.id, purchases.guideId))
        .innerJoin(guideVersions, eq(guideVersions.id, purchases.guideVersionId))
        .innerJoin(profiles, eq(profiles.userId, purchases.sellerId))
        .innerJoin(legalTexts, eq(legalTexts.id, purchases.consentTextId))
        .where(eq(purchases.id, id));

      return row;
    },

    /** The rate of a country today, in basis points. */
    findVatRate: async (country: string): Promise<number | undefined> => {
      const today = new Date().toISOString().slice(0, 10);
      const [row] = await db
        .select({ rateBp: vatRates.rateBp })
        .from(vatRates)
        .where(and(eq(vatRates.country, country), lte(vatRates.validFrom, today)))
        .orderBy(desc(vatRates.validFrom))
        .limit(1);

      return row?.rateBp;
    },
  };
}

/** What Stripe's messages change. */
function paymentsIn(db: Db) {
  return {
    /** Undefined when we have no such purchase. */
    findPrice: async (sessionId: string, tx: Tx): Promise<number | undefined> => {
      const [row] = await tx
        .select({ priceCents: purchases.priceCents })
        .from(purchases)
        .where(eq(purchases.stripeCheckoutSessionId, sessionId));

      return row?.priceCents;
    },

    /** Undefined when it was paid before, or isn't there. */
    markPaid: async (sessionId: string, payment: Payment, tx: Tx) => {
      const now = new Date();
      const [row] = await tx
        .update(purchases)
        .set({ ...payment, status: 'paid', paidAt: now, updatedAt: now })
        .where(
          and(
            eq(purchases.stripeCheckoutSessionId, sessionId),
            // Money that arrives after all still buys the guide.
            inArray(purchases.status, ['pending', 'expired']),
          ),
        )
        .returning({ id: purchases.id, buyerId: purchases.buyerId });
      if (!row) return undefined;

      const [buyer] = await tx
        .select({ language: profiles.locale })
        .from(profiles)
        .where(eq(profiles.userId, row.buyerId));

      return buyer && { ...row, ...buyer };
    },

    markExpired: async (sessionId: string, connection: Db | Tx = db): Promise<void> => {
      await connection
        .update(purchases)
        .set({ status: 'expired', updatedAt: new Date() })
        .where(
          and(eq(purchases.stripeCheckoutSessionId, sessionId), eq(purchases.status, 'pending')),
        );
    },
  };
}
