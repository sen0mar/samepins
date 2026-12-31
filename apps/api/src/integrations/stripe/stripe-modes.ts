import type { Logger } from 'pino';
import { createStripeGateway, type StripeGateway } from './stripe-gateway';

export type StripeMode = 'test' | 'live';

/** Undefined: that mode isn't set up here, so what needs it answers 503. */
export type StripeModes = Record<StripeMode, StripeGateway | undefined>;

export interface StripeSettings {
  testKey?: string | undefined;
  testWebhookSecret?: string | undefined;
  liveKey?: string | undefined;
  liveWebhookSecret?: string | undefined;
}

/**
 * One client per mode. A missing or misplaced key turns that mode off and never stops the API:
 * people must still be able to sign in and read their guides.
 */
export function createStripeModes(settings: StripeSettings, logger: Logger): StripeModes {
  const gatewayFor = (mode: StripeMode, key: string | undefined, webhookSecret?: string) => {
    if (!key) return undefined;

    if (!new RegExp(`^(sk|rk)_${mode}_`).test(key)) {
      logger.error(`STRIPE_${mode.toUpperCase()}_SECRET_KEY is not a ${mode} key: ignored`);

      return undefined;
    }

    return createStripeGateway({ secretKey: key, webhookSecret });
  };

  return {
    test: gatewayFor('test', settings.testKey, settings.testWebhookSecret),
    live: gatewayFor('live', settings.liveKey, settings.liveWebhookSecret),
  };
}
