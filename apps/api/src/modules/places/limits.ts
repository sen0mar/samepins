import type { RateLimit } from '../../shared/rate-limit';

/** docs/backend/cross-cutting.md "Rate limiting". */
export const LIMITS = {
  searchesPerUser: { name: 'place-search:user', max: 30, windowSeconds: 60 },
} satisfies Record<string, RateLimit>;
