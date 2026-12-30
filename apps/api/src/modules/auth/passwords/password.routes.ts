import {
  changePassword,
  getSignInMethods,
  requestPasswordReset,
  resetPassword,
} from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../../shared/contract';

const notImplemented = () => Promise.reject(new Error('not implemented'));

export function passwordRoutes(): ImplementedRoute[] {
  return [
    implement(requestPasswordReset, notImplemented),
    implement(resetPassword, notImplemented),
    implement(changePassword, notImplemented),
    implement(getSignInMethods, notImplemented),
  ];
}
