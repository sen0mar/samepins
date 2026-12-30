import type { giveSignUpConsent, signUp } from '@samepins/shared';
import { networkOf } from '../../shared/client-ip';
import { AppError } from '../../shared/errors';
import type { Consent } from '../profiles';
import { refuseRobots, type AuthDeps, type Body, type Caller } from './auth-deps';
import { asOurErrors, consentRequired } from './auth-errors';
import { LIMITS } from './limits';

export interface SignUpService {
  /** Returns the value of the consent cookie. */
  giveConsent: (body: Body<typeof giveSignUpConsent>, caller: Caller) => Promise<string>;
  signUp: (body: Body<typeof signUp>, caller: Caller) => Promise<void>;
}

export function createSignUpService(deps: AuthDeps): SignUpService {
  const { library, repo, consentCookie, legal, profiles, limiter, leakedPasswords } = deps;

  /** For someone signed in whose account has no profile: the consent was the missing part. */
  const finishAccount = async (consent: Consent, { headers }: Caller) => {
    const user = (await library.api.getSession({ headers }))?.user;
    if (!user || (await profiles.exists(user.id))) return;

    await profiles.create({ userId: user.id, displayName: user.name, consent });
  };

  return {
    giveConsent: async ({ termsTextId, locale }, caller) => {
      if (!(await legal.isCurrentTerms(termsTextId))) {
        throw new AppError(409, 'CONSENT_REQUIRED', 'The Terms have a new version');
      }

      const consent = { termsTextId, locale, acceptedAt: new Date() };
      await finishAccount(consent, caller);

      return consentCookie.seal(consent);
    },

    signUp: async ({ name, email, password, captchaToken }, caller) => {
      await limiter.check(LIMITS.signUpPerNetwork, networkOf(caller.ip));
      await refuseRobots(deps.botCheck, captchaToken, caller);
      await limiter.check(LIMITS.signUpPerEmail, email);

      if (!consentCookie.read(caller.headers)) throw consentRequired();
      if (await leakedPasswords.include(password)) {
        throw new AppError(422, 'PASSWORD_COMPROMISED', 'Choose another password');
      }

      // An address nobody confirmed belongs to nobody: the newest sign-up counts.
      await repo.removeUnverified(email);
      await asOurErrors(
        library.api.signUpEmail({ body: { name, email, password }, headers: caller.headers }),
      );

      // Signing up sends a code: the next one has to wait like any other.
      await limiter.allows(LIMITS.codePause, email);
    },
  };
}
