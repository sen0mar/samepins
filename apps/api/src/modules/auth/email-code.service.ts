import type { sendVerificationCode, verifyEmail } from '@samepins/shared';
import { networkOf } from '../../shared/client-ip';
import { refuseRobots, type AuthDeps, type Body } from './auth-deps';
import { asOurErrors, wrongCode } from './auth-errors';
import type { Caller } from './caller';
import { LIMITS } from './limits';
import { hashPassword, verifyPassword } from './passwords';

export interface EmailCodeService {
  sendCode: (body: Body<typeof sendVerificationCode>, caller: Caller) => Promise<void>;
  /** Sends one unless the last one has just left. */
  sendCodeIfAllowed: (email: string, caller: Caller) => Promise<void>;
  /** Returns the cookies that sign the person in. */
  verifyEmail: (body: Body<typeof verifyEmail>, caller: Caller) => Promise<Headers>;
}

export function createEmailCodeService(deps: AuthDeps): EmailCodeService {
  const { library, repo, limiter } = deps;

  const sendCodeTo = async (email: string, { headers }: Caller) => {
    const account = await repo.findByEmail(email);
    if (!account || account.isVerified) return;

    await library.api.sendVerificationOTP({
      body: { email, type: 'email-verification' },
      headers,
    });
  };

  return {
    sendCode: async ({ email, captchaToken }, caller) => {
      await limiter.check(LIMITS.codePerNetwork, networkOf(caller.ip));
      await refuseRobots(deps.botCheck, captchaToken, caller);
      await limiter.check(LIMITS.codePause, email);
      await limiter.check(LIMITS.codePerEmail, email);

      await sendCodeTo(email, caller);
    },

    sendCodeIfAllowed: async (email, caller) => {
      if (!(await limiter.allows(LIMITS.codePause, email))) return;
      if (!(await limiter.allows(LIMITS.codePerEmail, email))) return;

      await sendCodeTo(email, caller);
    },

    verifyEmail: async ({ email, password, code }, caller) => {
      await limiter.check(LIMITS.verifyPerNetwork, networkOf(caller.ip));

      // The password first, so a stranger can't use up the owner's 5 tries.
      const account = await repo.findByEmail(email);
      const isTheirs = await isPasswordOf(account?.passwordHash, password);
      if (!isTheirs || account?.isVerified) throw wrongCode();

      const { headers: cookies } = await asOurErrors(
        library.api.verifyEmailOTP({
          body: { email, otp: code },
          headers: caller.headers,
          returnHeaders: true,
        }),
      );

      return cookies;
    },
  };
}

/** Takes as long when there is no such account, so the time of the answer tells nothing. */
async function isPasswordOf(hash: string | null | undefined, password: string): Promise<boolean> {
  if (hash) return verifyPassword({ hash, password });

  await hashPassword(password);

  return false;
}
