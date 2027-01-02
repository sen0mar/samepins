import { z } from '../zod';

/** A text that must say something. Spaces around it don't count. */
export const textSchema = (max: number) => z.string().trim().min(1).max(max);

/** A text that may be missing: an empty one counts as none. */
export const optionalTextSchema = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((text) => text || null)
    .nullable();

/** A list that names nothing twice. */
export const uniqueListSchema = <Item extends z.ZodType<string>>(item: Item, max: number) =>
  z
    .array(item)
    .max(max)
    .refine((items) => new Set(items).size === items.length, 'Something is in the list twice');
