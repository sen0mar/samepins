import {
  changePassword,
  getSignInMethods,
  requestPasswordReset,
  resetPassword,
} from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../../shared/contract';
import { callerOf, DONE, sendCookies } from '../caller';
import type { PasswordService } from './password.service';

export function passwordRoutes(passwords: PasswordService): ImplementedRoute[] {
  return [
    implement(requestPasswordReset, async ({ body, req }) => {
      await passwords.requestReset(body, callerOf(req));

      return DONE;
    }),

    implement(resetPassword, async ({ body, req }) => {
      await passwords.reset(body, callerOf(req));

      return DONE;
    }),

    implement(changePassword, async ({ body, user, req, res }) => {
      sendCookies(await passwords.change(body, user, callerOf(req)), res);

      return DONE;
    }),

    implement(getSignInMethods, ({ user }) => passwords.signInMethods(user)),
  ];
}
