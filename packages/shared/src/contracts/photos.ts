import {
  PHOTO_CONTENT_TYPES,
  PHOTO_IDS_MAX,
  PHOTO_MAX_BYTES,
  PHOTO_PURPOSES,
  PHOTO_STATUSES,
} from '../constants/photos';
import { doneSchema } from '../schemas/done';
import { locationSchema } from '../schemas/location';
import { z } from '../zod';
import { defineContract } from './contract';

/** Where to send the file, and the form fields that allow it, for 5 minutes. Only the first file counts. */
const photoUploadSchema = z
  .object({
    photoId: z.uuid(),
    url: z.url(),
    /** To send as they are, before the file, which comes last. */
    fields: z.record(z.string(), z.string()),
  })
  .meta({ id: 'PhotoUpload' });

export type PhotoUpload = z.infer<typeof photoUploadSchema>;

const photoStatusSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(PHOTO_STATUSES),
    /** The cleaned photo, once it is ready. */
    picture: z
      .object({
        thumbUrl: z.url(),
        width: z.number().int(),
        height: z.number().int(),
      })
      .nullable(),
    /** Where it was taken, if the file said so: a first idea for the pin, for a day at most. */
    gps: locationSchema.nullable(),
  })
  .meta({ id: 'PhotoStatus' });

export type PhotoStatus = z.infer<typeof photoStatusSchema>;

export const createPhotoUpload = defineContract({
  method: 'post',
  path: '/api/v1/photos/uploads',
  auth: 'user',
  summary: 'Ask to send a photo',
  body: z.object({
    purpose: z.enum(PHOTO_PURPOSES),
    contentType: z.enum(PHOTO_CONTENT_TYPES),
    bytes: z.number().int().min(1).max(PHOTO_MAX_BYTES),
  }),
  response: photoUploadSchema,
});

export const getPhotos = defineContract({
  method: 'get',
  path: '/api/v1/photos',
  auth: 'user',
  summary: 'How your photos are doing',
  query: z.object({
    /** With commas in between. */
    ids: z
      .string()
      .transform((text) => text.split(','))
      .pipe(z.array(z.uuid()).max(PHOTO_IDS_MAX)),
  }),
  response: z.object({ photos: z.array(photoStatusSchema) }).meta({ id: 'PhotoStatuses' }),
});

export const deletePhoto = defineContract({
  method: 'delete',
  path: '/api/v1/photos/:id',
  auth: 'user',
  summary: 'Delete a photo that no guide or trip uses',
  params: z.object({ id: z.uuid() }),
  response: doneSchema,
});
