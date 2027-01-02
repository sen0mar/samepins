import { z } from '../zod';

/** Two capital letters, e.g. `PT`. */
export const countrySchema = z.string().regex(/^[A-Z]{2}$/);
