import {
  giveSignUpConsent,
  sendVerificationCode,
  signIn,
  signOut,
  signUp,
  verifyEmail,
} from '@samepins/shared';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { clientIpOf } from '../../shared/client-ip';
import { implement, type Authenticate, type ImplementedRoute } from '../../shared/contract';
import type { Caller } from './auth-deps';
import type { ConsentCookie } from './consent-cookie';
import type { EmailCodeService } from './email-code.service';
import type { SignInService } from './sign-in.service';
import type { SignUpService } from './sign-up.service';

const DONE = { status: 'ok' } as const;

export interface AuthRoutesDeps {
  signUps: SignUpService;
  emailCodes: EmailCodeService;
  signIns: SignInService;
  consentCookie: ConsentCookie;
}

export function authRoutes(deps: AuthRoutesDeps): ImplementedRoute[] {
  const { signUps, emailCodes, signIns, consentCookie } = deps;

  return [
    implement(giveSignUpConsent, async ({ body, req, res }) => {
      const value = await signUps.giveConsent(body, callerOf(req));
      res.cookie(consentCookie.name, value, consentCookie.options);

      return DONE;
    }),

    implement(signUp, async ({ body, req }) => {
      await signUps.signUp(body, callerOf(req));

      return DONE;
    }),

    implement(sendVerificationCode, async ({ body, req }) => {
      await emailCodes.sendCode(body, callerOf(req));

      return DONE;
    }),

    implement(verifyEmail, async ({ body, req, res }) => {
      sendCookies(await emailCodes.verifyEmail(body, callerOf(req)), res);

      return DONE;
    }),

    implement(signIn, async ({ body, req, res }) => {
      sendCookies(await signIns.signIn(body, callerOf(req)), res);

      return DONE;
    }),

    implement(signOut, async ({ req, res }) => {
      sendCookies(await signIns.signOut(callerOf(req)), res);

      return DONE;
    }),
  ];
}

/** Guards the routes for signed-in people, and keeps their session fresh. */
export function authenticateWith(signIns: SignInService): Authenticate {
  return async (req, res) => {
    const { user, cookies } = await signIns.whoIs(callerOf(req));
    sendCookies(cookies, res);

    return user;
  };
}

const callerOf = (req: Request): Caller => ({
  ip: clientIpOf(req),
  headers: fromNodeHeaders(req.headers),
});

function sendCookies(cookies: Headers, res: Response): void {
  for (const cookie of cookies.getSetCookie()) res.append('Set-Cookie', cookie);
}
