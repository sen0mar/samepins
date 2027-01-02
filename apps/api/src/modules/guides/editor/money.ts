import { GUIDE_LIMITS, type Currency } from '@samepins/shared';
import { AppError } from '../../../shared/errors';
import type { FxService, InEuros } from '../../fx';

export type ToEuros = Pick<FxService, 'inEuros'>['inEuros'];

interface Money {
  amountMinor: number;
  currency: Currency;
}

/** An amount with its value in euros. Throws a 400 if that is more than any trip costs. */
export async function withEuros(
  { amountMinor, currency }: Money,
  toEuros: ToEuros,
): Promise<Money & InEuros> {
  const inEuros = await toEuros({ amountMinor, currency });

  if ((inEuros.eurCents ?? 0) > GUIDE_LIMITS.amountEurCents) {
    throw new AppError(400, 'VALIDATION_FAILED', 'This amount is too high');
  }

  return { amountMinor, currency, ...inEuros };
}
