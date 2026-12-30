import {
  changePassword,
  getSignInMethods,
  giveSignUpConsent,
  requestPasswordReset,
  resetPassword,
  sendVerificationCode,
  signIn,
  signOut,
  signUp,
  verifyEmail,
} from './auth';
import { getHealth } from './health';
import { getLegalText } from './legal';
import { getMe } from './profiles';

export * from './auth';
export { defineContract, type HttpMethod, type RouteAuth, type RouteContract } from './contract';
export { getHealth } from './health';
export { getLegalText, type LegalText } from './legal';
export { getMe, type Me } from './profiles';

/** Every route contract, for the OpenAPI document. */
export const allContracts = [
  getHealth,
  giveSignUpConsent,
  signUp,
  sendVerificationCode,
  verifyEmail,
  signIn,
  signOut,
  requestPasswordReset,
  resetPassword,
  changePassword,
  getMe,
  getSignInMethods,
  getLegalText,
];
