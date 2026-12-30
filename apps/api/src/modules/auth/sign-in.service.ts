import type { Me, signIn } from '@samepins/shared';
import { networkOf } from '../../shared/client-ip';
import { AppError } from '../../shared/errors';
import { refuseRobots, type AuthDeps, type Body } from './auth-deps';
import { asOurErrors } from './auth-errors';
import type { Caller } from './caller';
import type { EmailCodeService } from './email-code.service';
import { LIMITS } from './limits';

/** `Headers` in an answer are the cookies to send. */
export interface SignInService {
  signIn: (body: Body<typeof signIn>, caller: Caller) => Promise<Headers>;
  signOut: (caller: Caller) => Promise<Headers>;
  whoIs: (caller: Caller) => Promise<{ user: Me; cookies: Headers }>;
}

export function createSignInService(
  deps: AuthDeps & Pick<EmailCodeService, 'sendCodeIfAllowed'>,
): SignInService {
  const { library, profiles, limiter, sendCodeIfAllowed } = deps;

  return {
    signIn: async ({ email, password, captchaToken }, caller) => {
      await limiter.check(LIMITS.signInPerNetwork, networkOf(caller.ip));
      await refuseRobots(deps.botCheck, captchaToken, caller);
      await limiter.check(LIMITS.signInPerEmail, email);

      try {
        const { headers: cookies } = await asOurErrors(
          library.api.signInEmail({
            body: { email, password },
            headers: caller.headers,
            returnHeaders: true,
          }),
        );

        return cookies;
      } catch (error) {
        // The password was right, so this is the person who signed up.
        if (error instanceof AppError && error.code === 'EMAIL_NOT_VERIFIED') {
          await sendCodeIfAllowed(email, caller);
        }

        throw error;
      }
    },

    signOut: async ({ headers }) =>
      (await library.api.signOut({ headers, returnHeaders: true })).headers,

    whoIs: async ({ headers }) => {
      const { headers: cookies, response } = await library.api.getSession({
        headers,
        returnHeaders: true,
      });
      if (!response) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in first');

      const { user, session } = response;

      return { user: await profiles.admit(user.id, new Date(session.createdAt)), cookies };
    },
  };
}
