import type { RateLimit } from '../../shared/rate-limit';

/** docs/backend/cross-cutting.md "Rate limiting". */
export const LIMITS = {
  checkoutPerUser: { name: 'checkout:user', max: 10, windowSeconds: 60 },
} satisfies Record<string, RateLimit>;
