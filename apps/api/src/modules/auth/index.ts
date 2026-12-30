import type { Db } from '@samepins/db';
import type { Logger } from 'pino';
import type { LeakedPasswords } from '../../integrations/pwned-passwords';
import type { BotCheck } from '../../integrations/turnstile';
import type { Authenticate, ImplementedRoute } from '../../shared/contract';
import type { RateLimiter } from '../../shared/rate-limit';
import type { LegalService } from '../legal';
import type { AuthEmail } from '../notifications';
import { suspended, type ProfilesService } from '../profiles';
import { consentRequired } from './auth-errors';
import { createAuthRepository } from './auth.repository';
import { authenticateWith, authRoutes } from './auth.routes';
import { createBetterAuth, isHttps, type AuthEvents } from './better-auth';
import { createConsentCookie, type ConsentCookie } from './consent-cookie';
import { createEmailCodeService } from './email-code.service';
import { passwordRoutes } from './passwords';
import { createSignInService } from './sign-in.service';
import { createSignUpService } from './sign-up.service';

export interface AuthModuleDeps {
  db: Db;
  logger: Logger;
  siteUrl: string;
  secret: string;
  limiter: RateLimiter;
  legal: LegalService;
  profiles: ProfilesService;
  botCheck: BotCheck;
  leakedPasswords: LeakedPasswords;
  sendEmail: (email: AuthEmail) => Promise<void>;
}

export interface AuthModule {
  routes: ImplementedRoute[];
  authenticate: Authenticate;
  /** Waits for the emails that are still on their way to the queue. */
  settled: () => Promise<void>;
}

export function createAuth(deps: AuthModuleDeps): AuthModule {
  const { db, logger, siteUrl, secret } = deps;
  const consentCookie = createConsentCookie({ secret, secure: isHttps(siteUrl) });
  const background = new Set<Promise<unknown>>();

  const library = createBetterAuth({
    db,
    siteUrl,
    secret,
    logger,
    events: authEvents(deps, consentCookie),
    inBackground: (work) => {
      background.add(work);
      void work.finally(() => background.delete(work));
    },
  });

  const shared = { ...deps, library, consentCookie, repo: createAuthRepository(db) };
  const emailCodes = createEmailCodeService(shared);
  const signUps = createSignUpService(shared);
  const signIns = createSignInService({
    ...shared,
    sendCodeIfAllowed: emailCodes.sendCodeIfAllowed,
  });

  return {
    routes: [...authRoutes({ signUps, emailCodes, signIns, consentCookie }), ...passwordRoutes()],
    authenticate: authenticateWith(signIns),
    settled: async () => {
      await Promise.allSettled(background);
    },
  };
}

function authEvents(
  { profiles, sendEmail }: AuthModuleDeps,
  consentCookie: ConsentCookie,
): AuthEvents {
  const consentIn = (headers: Headers | undefined) => {
    const consent = headers && consentCookie.read(headers);
    if (!consent) throw consentRequired();

    return consent;
  };

  return {
    beforeAccount: (headers) => {
      consentIn(headers);
    },
    afterAccount: ({ id, name }, headers) =>
      profiles.create({ userId: id, displayName: name, consent: consentIn(headers) }),
    beforeSession: async (userId) => {
      if (await profiles.isSuspended(userId)) throw suspended();
    },
    sendCode: async (to, code) => {
      const language = await profiles.languageOf(to);
      await sendEmail({ to, language, content: { template: 'verification-code', code } });
    },
    onTakenEmail: async (to) => {
      const language = await profiles.languageOf(to);
      await sendEmail({ to, language, content: { template: 'sign-up-attempt' } });
    },
  };
}
