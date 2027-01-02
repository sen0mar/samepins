import { BLUR_DATA_MAX, PHOTO_ERRORS } from '../constants/photos';
import { z } from '../zod';
import { locationSchema } from './location';

/** Fits a Postgres `bigint`. As text, because JSON's numbers lose the last digits. */
const fingerprintSchema = z
  .string()
  .regex(/^-?\d{1,19}$/, { abort: true })
  .refine((text) => BigInt.asIntN(64, BigInt(text)) === BigInt(text));

/**
 * What the photo Lambda tells the API, through the queue (docs/backend/async-and-emails.md "Photos and
 * async work"). The only place where a photo's position travels: never log one of these.
 */
export const photoReadySchema = z.discriminatedUnion('status', [
  z.object({
    photoId: z.uuid(),
    status: z.literal('ready'),
    /** Of the file people see on a screen, not of the one that was sent. */
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    bytes: z.number().int().positive(),
    /** What the picture looks like, in 64 bits: two copies of one picture differ in a few at most. */
    phash: fingerprintSchema,
    hasCameraExif: z.boolean(),
    blurData: z.string().startsWith('data:image/webp;base64,').max(BLUR_DATA_MAX),
    gps: locationSchema.optional(),
  }),
  z.object({
    photoId: z.uuid(),
    status: z.literal('failed'),
    error: z.enum(PHOTO_ERRORS),
  }),
]);

export type PhotoReady = z.infer<typeof photoReadySchema>;
