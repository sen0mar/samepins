/** How far a seller is, as the fake Stripe would tell it. */
export interface FakeProgress {
  onboardingStatus: 'not_started' | 'pending' | 'action_needed' | 'complete';
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
}

/** Who an account was opened for. */
interface FakeNewAccount {
  userId: string;
  country: string;
}

/** A payment page the app asked for. */
export interface FakeNewCheckout {
  accountId: string;
  purchaseId: string;
  title: string;
  priceCents: number;
  applicationFeeCents: number;
  buyerEmail: string;
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
  notes: Record<string, string>;
}

/** What a page knows once somebody has paid there. */
interface FakePayment {
  isPaid: boolean;
  feeCents: number | null;
  paymentIntentId: string | null;
  chargeId: string | null;
  cardCountry: string | null;
}

export interface FakeCheckout extends FakeCheckoutKey, FakePayment {
  url: string | null;
  status: 'open' | 'complete' | 'expired';
  totalCents: number | null;
  currency: string | null;
  livemode: boolean;
  notes: Record<string, string>;
  expiresAt: Date;
}

interface FakeCheckoutKey {
  accountId: string;
  sessionId: string;
}

/** The payment pages of the fake Stripe. */
interface FakeCheckouts {
  openCheckout: (checkout: FakeNewCheckout) => Promise<FakeCheckout>;
  findCheckout: (key: FakeCheckoutKey) => Promise<FakeCheckout | undefined>;
  closeCheckout: (key: FakeCheckoutKey) => Promise<FakeCheckout | undefined>;
  /** Every page so far, by its id. A test changes one as Stripe would. */
  checkouts: Map<string, FakeCheckout>;
  /** What the app asked for, oldest first. */
  asked: FakeNewCheckout[];
}

/** What changes on the page of the €8 sample guide once a French card has paid there. */
export const PAID_CHECKOUT = {
  url: null,
  status: 'complete',
  isPaid: true,
  feeCents: 160,
  chargeId: 'ch_1',
  cardCountry: 'FR',
} as const;

/** A Stripe in memory: accounts are opened at once, and a test says how far each one is. */
export interface FakeStripe extends FakeCheckouts {
  createAccount: (seller: FakeNewAccount) => Promise<string>;
  onboardingUrl: (accountId: string, returnUrl: string) => Promise<string>;
  findAccount: (accountId: string) => Promise<FakeProgress | undefined>;
  /** Every account so far, by its id. Remove one: its seller has disconnected it. */
  accounts: Map<string, FakeProgress>;
  opened: FakeNewAccount[];
}

/** What a seller has once Stripe is satisfied. */
export const ONBOARDED: FakeProgress = {
  onboardingStatus: 'complete',
  chargesEnabled: true,
  payoutsEnabled: true,
};

export function fakeStripe(): FakeStripe {
  const accounts = new Map<string, FakeProgress>();
  const opened: FakeNewAccount[] = [];

  return {
    ...fakeCheckouts(),

    createAccount: (seller) => {
      const id = `acct_${String(accounts.size + 1)}_${seller.userId}`;
      opened.push(seller);
      accounts.set(id, {
        onboardingStatus: 'action_needed',
        chargesEnabled: false,
        payoutsEnabled: false,
      });

      return Promise.resolve(id);
    },
    onboardingUrl: (accountId, returnUrl) =>
      Promise.resolve(`https://stripe.test/${accountId}?back=${encodeURIComponent(returnUrl)}`),
    findAccount: (accountId) => Promise.resolve(accounts.get(accountId)),
    accounts,
    opened,
  };
}

function fakeCheckouts(): FakeCheckouts {
  const checkouts = new Map<string, FakeCheckout>();
  const asked: FakeNewCheckout[] = [];

  return {
    openCheckout: (checkout) => {
      const { accountId, purchaseId, priceCents, notes, expiresAt } = checkout;
      const sessionId = `cs_test_${purchaseId}`;
      const page: FakeCheckout = {
        accountId,
        sessionId,
        url: `https://checkout.stripe.test/${sessionId}`,
        status: 'open',
        isPaid: false,
        totalCents: priceCents,
        currency: 'eur',
        livemode: false,
        feeCents: null,
        notes,
        expiresAt,
        paymentIntentId: null,
        chargeId: null,
        cardCountry: null,
      };
      asked.push(checkout);
      checkouts.set(sessionId, page);

      return Promise.resolve(page);
    },
    findCheckout: ({ sessionId }) => Promise.resolve(checkouts.get(sessionId)),
    closeCheckout: ({ sessionId }) => {
      const page = checkouts.get(sessionId);
      const closed = page && {
        ...page,
        ...(page.status === 'open' && { status: 'expired' as const, url: null }),
      };
      if (closed) checkouts.set(sessionId, closed);

      return Promise.resolve(closed);
    },
    checkouts,
    asked,
  };
}
