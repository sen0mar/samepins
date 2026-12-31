import type { Tx } from '@samepins/db';
import type {
  StripeEvent,
  StripeGateway,
  StripeMode,
  StripeModes,
} from '../../integrations/stripe';
import { AppError } from '../../shared/errors';
import type { SellersService } from '../sellers';
import type { WebhooksRepository } from './webhooks.repository';

interface StripeMessage {
  mode: StripeMode;
  /** What arrived, byte for byte: the signature is about exactly that. */
  body: Buffer;
  signature: string;
}

export interface WebhooksService {
  /** Deals with a message from Stripe, once. When it throws, Stripe sends it again for 3 days. */
  receive: (message: StripeMessage) => Promise<void>;
}

export interface WebhooksServiceDeps {
  repo: WebhooksRepository;
  stripe: StripeModes;
  sellers: SellersService;
}

export function createWebhooksService(deps: WebhooksServiceDeps): WebhooksService {
  const { repo, stripe, sellers } = deps;

  return {
    receive: async ({ mode, body, signature }) => {
      const gateway = stripe[mode];
      if (!gateway) throw new AppError(503, 'SERVICE_UNAVAILABLE', `No ${mode} mode here`);

      const event = gateway.readEvent(body, signature);
      if (event.livemode && mode === 'test') {
        throw new AppError(400, 'VALIDATION_FAILED', 'Real money at the address for tests');
      }
      // Stripe also sends tests to the live address of a platform: right, but not for us.
      if (!event.livemode && mode === 'live') return;
      if (await repo.isKnown(event.id)) return;

      await reported(async () => {
        // Stripe is asked before the transaction, so a slow answer holds no database connection.
        const apply = await effectOf(event, gateway, sellers);
        await repo.once(event, apply);
      });
    },
  };
}

/** Nobody waits for the answer to a message, so any failure counts as ours: Sentry hears of it. */
async function reported(work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    throw new Error('A message from Stripe could not be dealt with', { cause: error });
  }
}

type Effect = (tx: Tx) => Promise<void>;

const NOTHING: Effect = () => Promise.resolve();

async function effectOf(
  { type, accountId }: StripeEvent,
  gateway: StripeGateway,
  sellers: SellersService,
): Promise<Effect> {
  if (!accountId) return NOTHING;

  if (type === 'account.updated') {
    // Not what the event says: events can arrive in another order than they happened.
    const askedAt = new Date();
    const progress = await gateway.findAccount(accountId);
    if (!progress) return NOTHING;

    return (tx) => sellers.applyProgress({ stripeAccountId: accountId, progress, askedAt }, tx);
  }

  if (type === 'account.application.deauthorized') {
    return (tx) => sellers.applyDisconnection(accountId, tx);
  }

  return NOTHING;
}
