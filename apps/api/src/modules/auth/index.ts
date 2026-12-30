import type { Db } from '@samepins/db';
import { localizedPath } from '@samepins/shared';
import type { Logger } from 'pino';
import type { LeakedPasswords } from '../../integrations/pwned-passwords';
import type { BotCheck } from '../../integrations/turnstile';
import type { Authenticate, ImplementedRoute } from '../../shared/contract';
import type { RateLimiter } from '../../shared/rate-limit';
import type { LegalService } from '../legal';
import type { AuthEmail } from '../notifications';
import { suspended, type ProfilesService } from '../profiles';
import { consentRequired } from './auth-errors';
import { createAuthRepository, type AuthRepository } from './auth.repository';
import { authenticateWith, authRoutes } from './auth.routes';
import { createBetterAuth, isHttps, type AuthEvents } from './better-auth';
import { createConsentCookie, type ConsentCookie } from './consent-cookie';
import { createEmailCodeService } from './email-code.service';
import {
  createPasswordChanged,
  createPasswordService,
  passwordRoutes,
  type PasswordChanged,
} from './passwords';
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
  const repo = createAuthRepository(db);
  const background = new Set<Promise<unknown>>();
  const inBackground = (work: Promise<unknown>) => {
    background.add(work);
    void work.finally(() => background.delete(work));
  };

  const passwordChanged = createPasswordChanged({ ...deps, repo, inBackground });
  const library = createBetterAuth({
    db,
    siteUrl,
    secret,
    logger,
    events: authEvents({ ...deps, repo, consentCookie, passwordChanged }),
    inBackground,
  });

  const shared = { ...deps, library, consentCookie, repo };
  const emailCodes = createEmailCodeService(shared);
  const signUps = createSignUpService(shared);
  const signIns = createSignInService({
    ...shared,
    sendCodeIfAllowed: emailCodes.sendCodeIfAllowed,
  });

  return {
    routes: [
      ...authRoutes({ signUps, emailCodes, signIns, consentCookie }),
      ...passwordRoutes(createPasswordService({ ...shared, passwordChanged })),
    ],
    authenticate: authenticateWith(signIns),
    settled: async () => {
      await Promise.allSettled(background);
    },
  };
}

interface AuthEventsDeps extends AuthModuleDeps {
  repo: AuthRepository;
  consentCookie: ConsentCookie;
  passwordChanged: PasswordChanged;
}

function authEvents(deps: AuthEventsDeps): AuthEvents {
  const { siteUrl, profiles, sendEmail, repo, consentCookie, passwordChanged } = deps;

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
    sendResetLink: async (to, token) => {
      const language = await profiles.languageOf(to);
      const page = new URL(localizedPath(language, '/reset-password'), siteUrl);
      // After a `#`, which browsers keep to themselves: no server or log ever sees the token.
      page.hash = `token=${token}`;

      await sendEmail({ to, language, content: { template: 'password-reset', link: page.href } });
    },
    afterReset: async (owner) => {
      await repo.confirmEmail(owner.id);
      await passwordChanged(owner, new Date());
    },
  };
}
