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

/** A Stripe in memory: accounts are opened at once, and a test says how far each one is. */
export interface FakeStripe {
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
