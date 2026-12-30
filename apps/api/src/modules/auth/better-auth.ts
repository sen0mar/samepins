import { account, session, user, verification, type Db } from '@samepins/db';
import { PASSWORD_LENGTH, RESET_LINK_MINUTES, VERIFICATION_CODE } from '@samepins/shared';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { betterAuth, type BetterAuthOptions } from 'better-auth/minimal';
import { emailOTP } from 'better-auth/plugins/email-otp';
import type { Logger } from 'pino';
import { hashPassword, verifyPassword, type Owner } from './passwords';

const DAY = 24 * 60 * 60;

/** What we do at the library's turning points. */
export interface AuthEvents {
  /** Throws to refuse the account. */
  beforeAccount: (headers: Headers | undefined) => void;
  afterAccount: (
    person: { id: string; name: string },
    headers: Headers | undefined,
  ) => Promise<void>;
  /** Throws to refuse the session. */
  beforeSession: (userId: string) => Promise<void>;
  sendCode: (email: string, code: string) => Promise<void>;
  /** Someone tried to sign up with an address that has an account. */
  onTakenEmail: (email: string) => Promise<void>;
  sendResetLink: (email: string, token: string) => Promise<void>;
  /** Someone chose a new password with an emailed link. */
  afterReset: (owner: Owner) => Promise<void>;
}

export interface BetterAuthDeps {
  db: Db;
  siteUrl: string;
  secret: string;
  logger: Logger;
  events: AuthEvents;
  /** Gets the work a visitor doesn't wait for, so the time of an answer tells nothing. */
  inBackground: (work: Promise<unknown>) => void;
}

/**
 * Better Auth's settings (docs/backend/auth.md). We call its functions from our own routes and
 * don't mount its handler: only the routes in our contracts exist, with our checks before them.
 */
export function createBetterAuth(deps: BetterAuthDeps) {
  const { db, siteUrl, secret, logger, events, inBackground } = deps;

  return betterAuth({
    baseURL: siteUrl,
    trustedOrigins: [siteUrl],
    secret,
    telemetry: { enabled: false },
    logger: logOnlyErrors(logger),

    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: { user, session, account, verification },
      transaction: true,
    }),
    databaseHooks: {
      user: {
        create: {
          before: (_person, context) => {
            events.beforeAccount(context?.headers);

            return Promise.resolve();
          },
          after: (person, context) => events.afterAccount(person, context?.headers),
        },
      },
      session: { create: { before: ({ userId }) => events.beforeSession(userId) } },
    },

    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: {
      cookiePrefix: 'samepins',
      useSecureCookies: isHttps(siteUrl),
      database: { generateId: 'uuid' },
      ipAddress: { disableIpTracking: true },
      backgroundTasks: { handler: inBackground },
    },
    rateLimit: { enabled: false },

    emailAndPassword: passwordSettings(events),
    // A reset link opens an account, so the library's table only gets its hash.
    verification: {
      storeIdentifier: { default: 'plain', overrides: { 'reset-password:': 'hashed' } },
    },
    emailVerification: { autoSignInAfterVerification: true },
    plugins: [
      emailOTP({
        otpLength: VERIFICATION_CODE.digits,
        expiresIn: VERIFICATION_CODE.minutes * 60,
        allowedAttempts: VERIFICATION_CODE.attempts,
        storeOTP: 'hashed',
        overrideDefaultEmailVerification: true,
        sendVerificationOTP: ({ email, otp }) => events.sendCode(email, otp),
      }),
    ],
  });
}

function passwordSettings(events: AuthEvents) {
  return {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: PASSWORD_LENGTH.min,
    maxPasswordLength: PASSWORD_LENGTH.max,
    password: { hash: hashPassword, verify: verifyPassword },
    onExistingUserSignUp: ({ user: owner }) => events.onTakenEmail(owner.email),

    resetPasswordTokenExpiresIn: RESET_LINK_MINUTES * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user: owner, token }) => events.sendResetLink(owner.email, token),
    onPasswordReset: ({ user: owner }) => events.afterReset(owner),
  } satisfies BetterAuthOptions['emailAndPassword'];
}

export type BetterAuth = ReturnType<typeof createBetterAuth>;

export const isHttps = (url: string) => new URL(url).protocol === 'https:';

/** The library's milder messages can hold an email address, so they are left out. */
function logOnlyErrors(logger: Logger) {
  return {
    level: 'error' as const,
    log: (_level: string, message: string, ...details: unknown[]) => {
      const err = details.find((detail) => detail instanceof Error);

      logger.error({ ...(err && { err }) }, `Better Auth: ${message}`);
    },
  };
}
