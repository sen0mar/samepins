import { createPhotoUpload, deletePhoto, getPhotos } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { PhotosService } from './photos.service';

export function photosRoutes(photos: PhotosService): ImplementedRoute[] {
  return [
    implement(createPhotoUpload, ({ user, body }) => photos.startUpload(user, body)),

    implement(getPhotos, async ({ user, query }) => ({
      photos: await photos.statusOf(user.id, query.ids),
    })),

    implement(deletePhoto, async ({ user, params }) => {
      await photos.delete({ id: params.id, ownerId: user.id });

      return { status: 'ok' as const };
    }),
  ];
}
