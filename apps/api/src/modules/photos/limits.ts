import type { RateLimit } from '../../shared/rate-limit';

/** docs/backend/cross-cutting.md "Rate limiting". */
export const LIMITS = {
  uploadsPerUser: { name: 'photo-upload:user', max: 100, windowSeconds: 60 * 60 },
} satisfies Record<string, RateLimit>;
