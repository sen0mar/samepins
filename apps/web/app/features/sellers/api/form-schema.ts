import { setBirthDate, startSelling } from '@samepins/shared';
import { z } from 'zod';

/** The same rules as the API's. The birth date is only asked of people who never gave it. */
export const startSellingSchema = (asksBirthDate: boolean) =>
  z.object({
    birthDate: asksBirthDate ? setBirthDate.body.shape.birthDate : z.string(),
    sellerType: startSelling.body.shape.sellerType,
    country: startSelling.body.shape.country,
    accepted: z.literal(true),
  });

export type StartSellingValues = z.output<ReturnType<typeof startSellingSchema>>;
