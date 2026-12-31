import { sellerAccounts, type Db, type DbOrTx } from '@samepins/db';
import { and, eq, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import type { SellerProgress } from '../../integrations/stripe';

type NewSeller = typeof sellerAccounts.$inferInsert;
export type SellerRow = typeof sellerAccounts.$inferSelect;

/** One person has a seller account per kind of money: real, or Stripe's test mode. */
export interface SellerKey {
  userId: string;
  livemode: boolean;
}

/** What Stripe answered about an account, and when it was asked. */
export interface StripeAnswer {
  stripeAccountId: string;
  progress: SellerProgress;
  askedAt: Date;
}

export interface SellersRepository {
  find: (key: SellerKey) => Promise<SellerRow | undefined>;
  /**
   * Adds the seller, or keeps the newest agreement of one who is there. Their country only changes
   * while they have no Stripe account.
   */
  saveAgreement: (seller: NewSeller) => Promise<SellerRow>;
  /** Keeps the first Stripe account a seller gets, and says which one that is. */
  keepStripeAccount: (key: SellerKey, stripeAccountId: string) => Promise<string>;
  /** Leaves the row alone if it already holds a newer answer. */
  saveProgress: (answer: StripeAnswer, db?: DbOrTx) => Promise<void>;
  /** The seller has left with their Stripe account: they can only sell again with a new one. */
  forgetStripeAccount: (stripeAccountId: string, db?: DbOrTx) => Promise<void>;
}

const WITHOUT_STRIPE = {
  stripeAccountId: null,
  onboardingStatus: 'not_started',
  chargesEnabled: false,
  payoutsEnabled: false,
} as const;

/** The new country, or the one the seller's Stripe account was opened in. */
const openCountry = sql`CASE WHEN ${sellerAccounts.stripeAccountId} IS NULL
  THEN excluded.country ELSE ${sellerAccounts.country} END`;

const isSeller = ({ userId, livemode }: SellerKey): SQL | undefined =>
  and(eq(sellerAccounts.userId, userId), eq(sellerAccounts.livemode, livemode));

export function createSellersRepository(db: Db): SellersRepository {
  const find = async (key: SellerKey) => {
    const [row] = await db.select().from(sellerAccounts).where(isSeller(key));

    return row;
  };

  return {
    find,

    saveAgreement: async (seller) => {
      const { agreementTextId, agreementAcceptedAt, sellerType } = seller;
      const [row] = await db
        .insert(sellerAccounts)
        .values(seller)
        .onConflictDoUpdate({
          target: [sellerAccounts.userId, sellerAccounts.livemode],
          set: {
            agreementTextId,
            agreementAcceptedAt,
            sellerType,
            country: openCountry,
            updatedAt: new Date(),
          },
        })
        .returning();

      return found(row);
    },

    keepStripeAccount: async (key, stripeAccountId) => {
      await db
        .update(sellerAccounts)
        .set({ stripeAccountId, onboardingStatus: 'action_needed', updatedAt: new Date() })
        .where(and(isSeller(key), isNull(sellerAccounts.stripeAccountId)));

      return found((await find(key))?.stripeAccountId);
    },

    saveProgress: async ({ stripeAccountId, progress, askedAt }, connection = db) => {
      const { stripeCheckedAt } = sellerAccounts;

      await connection
        .update(sellerAccounts)
        .set({ ...progress, stripeCheckedAt: askedAt, updatedAt: new Date() })
        .where(
          and(
            eq(sellerAccounts.stripeAccountId, stripeAccountId),
            or(isNull(stripeCheckedAt), lte(stripeCheckedAt, askedAt)),
          ),
        );
    },

    forgetStripeAccount: async (stripeAccountId, connection = db) => {
      await connection
        .update(sellerAccounts)
        .set({ ...WITHOUT_STRIPE, updatedAt: new Date() })
        .where(eq(sellerAccounts.stripeAccountId, stripeAccountId));
    },
  };
}

function found<Value>(value: Value | null | undefined): Value {
  if (value === null || value === undefined) throw new Error('The seller account has gone');

  return value;
}
