import { setBirthDate, startCheckout } from '@samepins/shared';
import { z } from 'zod';

/** In the list of countries: we can't sell to anyone who chooses it. */
export const ELSEWHERE = 'other';

const { residenceCountry } = startCheckout.body.shape;

/** The same rules as the API's. The country is only asked of people who never gave it. */
export const buySchema = (asksCountry: boolean) =>
  z.object({
    country: asksCountry ? residenceCountry.unwrap() : residenceCountry,
    accepted: z.literal(true),
  });

export type BuyValues = z.output<ReturnType<typeof buySchema>>;

export const birthDateSchema = setBirthDate.body;
