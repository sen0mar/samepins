import type { z } from 'zod';
import type { LeakedPasswords } from '../../integrations/pwned-passwords';
import type { BotCheck } from '../../integrations/turnstile';
import { AppError } from '../../shared/errors';
import type { RateLimiter } from '../../shared/rate-limit';
import type { LegalService } from '../legal';
import type { ProfilesService } from '../profiles';
import type { AuthRepository } from './auth.repository';
import type { BetterAuth } from './better-auth';
import type { Caller } from './caller';
import type { ConsentCookie } from './consent-cookie';

/** What signing up, confirming an email and signing in work with. */
export interface AuthDeps {
  library: BetterAuth;
  repo: AuthRepository;
  consentCookie: ConsentCookie;
  legal: LegalService;
  profiles: ProfilesService;
  limiter: RateLimiter;
  botCheck: BotCheck;
  leakedPasswords: LeakedPasswords;
}

export type Body<Contract extends { body: z.ZodType }> = z.infer<Contract['body']>;

export async function refuseRobots(
  botCheck: BotCheck,
  token: string,
  { ip }: Caller,
): Promise<void> {
  if (!(await botCheck.passes(token, ip))) {
    throw new AppError(403, 'CAPTCHA_FAILED', 'Reload the page and try again');
  }
}

export async function refuseLeaked(
  leakedPasswords: LeakedPasswords,
  password: string,
): Promise<void> {
  if (await leakedPasswords.include(password)) {
    throw new AppError(422, 'PASSWORD_COMPROMISED', 'Choose another password');
  }
}
