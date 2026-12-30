import type {
  changePassword,
  Me,
  requestPasswordReset,
  resetPassword,
  SignInMethods,
} from '@samepins/shared';
import { networkOf } from '../../../shared/client-ip';
import { refuseLeaked, refuseRobots, type AuthDeps, type Body } from '../auth-deps';
import { asOurErrors } from '../auth-errors';
import type { Caller } from '../caller';
import { LIMITS } from '../limits';
import type { PasswordChanged } from './password-changed';

export interface PasswordService {
  /** Emails a link if there is an account. Never says whether there is one. */
  requestReset: (body: Body<typeof requestPasswordReset>, caller: Caller) => Promise<void>;
  reset: (body: Body<typeof resetPassword>, caller: Caller) => Promise<void>;
  /** Returns the cookies of the new session, the only one left. */
  change: (body: Body<typeof changePassword>, user: Me, caller: Caller) => Promise<Headers>;
  signInMethods: (user: Me) => Promise<SignInMethods>;
}

export function createPasswordService(
  deps: AuthDeps & { passwordChanged: PasswordChanged },
): PasswordService {
  const { library, repo, limiter, leakedPasswords, passwordChanged } = deps;

  return {
    requestReset: async ({ email, captchaToken }, caller) => {
      await limiter.check(LIMITS.resetLinkPerNetwork, networkOf(caller.ip));
      await refuseRobots(deps.botCheck, captchaToken, caller);
      await limiter.check(LIMITS.resetLinkPerEmail, email);

      await library.api.requestPasswordReset({ body: { email }, headers: caller.headers });
    },

    // `passwordChanged` follows from the library's `onPasswordReset`: only it knows whose link it was.
    reset: async ({ token, newPassword }, { ip, headers }) => {
      await limiter.check(LIMITS.resetPerNetwork, networkOf(ip));
      await refuseLeaked(leakedPasswords, newPassword);

      await asOurErrors(library.api.resetPassword({ body: { token, newPassword }, headers }));
    },

    change: async ({ currentPassword, newPassword }, user, { headers }) => {
      await limiter.check(LIMITS.changePerUser, user.id);
      await refuseLeaked(leakedPasswords, newPassword);

      // Before the new session begins, so that one still counts.
      const sessionsFrom = new Date();
      const { headers: cookies } = await asOurErrors(
        library.api.changePassword({
          body: { currentPassword, newPassword, revokeOtherSessions: true },
          headers,
          returnHeaders: true,
        }),
      );
      await passwordChanged(user, sessionsFrom);

      return cookies;
    },

    signInMethods: ({ id }) => repo.signInMethods(id),
  };
}
