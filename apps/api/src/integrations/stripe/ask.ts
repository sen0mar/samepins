import { Stripe } from 'stripe';
import { AppError } from '../../shared/errors';

/** Asks Stripe something. Whatever goes wrong there becomes a 503 that keeps nothing of it. */
export async function ask<Answer>(question: () => Promise<Answer>): Promise<Answer> {
  try {
    return await question();
  } catch (error) {
    throw error instanceof Stripe.errors.StripeError ? unavailable(described(error)) : error;
  }
}

/** Only what helps to look it up at Stripe: its message can repeat what we sent, like an email. */
function described(error: InstanceType<typeof Stripe.errors.StripeError>): Error {
  const { type, code = 'no code', param = 'no field', requestId = 'no request' } = error;

  return new Error(`Stripe: ${type}, ${code}, ${param}, ${requestId}`);
}

export function unavailable(cause: unknown): AppError {
  return new AppError(503, 'SERVICE_UNAVAILABLE', 'Stripe is unavailable', { cause });
}

export const hasCode = (error: unknown, ...codes: string[]) =>
  error instanceof Stripe.errors.StripeError && codes.includes(error.code ?? '');
