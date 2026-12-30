import { isAPIError } from 'better-auth/api';
import { AppError } from '../../shared/errors';

export const wrongCode = () =>
  new AppError(400, 'INVALID_CODE', 'The code is wrong or has expired');

export const consentRequired = () =>
  new AppError(403, 'CONSENT_REQUIRED', 'Accept the Terms and confirm your age first');

// One answer for everything that can be wrong with a code, so it tells nothing.
const OURS: Record<string, () => AppError> = {
  INVALID_EMAIL_OR_PASSWORD: () =>
    new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is wrong'),
  EMAIL_NOT_VERIFIED: () =>
    new AppError(403, 'EMAIL_NOT_VERIFIED', 'Confirm your email with the code we sent'),
  INVALID_OTP: wrongCode,
  OTP_EXPIRED: wrongCode,
  TOO_MANY_ATTEMPTS: wrongCode,
};

/** Runs a function of Better Auth and turns its refusals into ours. The rest stays unexpected. */
export async function asOurErrors<Result>(work: Promise<Result>): Promise<Result> {
  try {
    return await work;
  } catch (error) {
    const code = isAPIError(error) ? error.body?.code : undefined;

    throw code && code in OURS ? OURS[code]?.() : error;
  }
}
