import { VERIFICATION_CODE } from '@samepins/shared';
import type { RateLimit } from '../../shared/rate-limit';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** docs/backend/cross-cutting.md "Rate limiting". Per email, network or person, never a lockout. */
export const LIMITS = {
  signInPerEmail: { name: 'sign-in:email', max: 10, windowSeconds: 15 * MINUTE },
  signInPerNetwork: { name: 'sign-in:network', max: 30, windowSeconds: 15 * MINUTE },

  signUpPerEmail: { name: 'sign-up:email', max: 5, windowSeconds: HOUR },
  signUpPerNetwork: { name: 'sign-up:network', max: 20, windowSeconds: HOUR },

  codePause: { name: 'code:pause', max: 1, windowSeconds: VERIFICATION_CODE.resendSeconds },
  codePerEmail: { name: 'code:email', max: 5, windowSeconds: HOUR },
  codePerNetwork: { name: 'code:network', max: 20, windowSeconds: HOUR },

  verifyPerNetwork: { name: 'verify:network', max: 20, windowSeconds: 15 * MINUTE },

  resetLinkPerEmail: { name: 'reset-link:email', max: 5, windowSeconds: HOUR },
  resetLinkPerNetwork: { name: 'reset-link:network', max: 20, windowSeconds: HOUR },
  resetPerNetwork: { name: 'reset:network', max: 20, windowSeconds: 15 * MINUTE },
  changePerUser: { name: 'change-password:user', max: 5, windowSeconds: 15 * MINUTE },
} satisfies Record<string, RateLimit>;
