import type { Db } from '@samepins/db';
import { createPhotosRepository } from './photos.repository';
import { createPhotosService, type PhotosDeps, type PhotosService } from './photos.service';
import { createResultsService, type ResultsDeps, type ResultsService } from './results.service';

export type Photos = PhotosService & ResultsService;

type Deps = Omit<PhotosDeps & ResultsDeps, 'repo'> & { db: Db };

export function createPhotos({ db, ...deps }: Deps): Photos {
  const repo = createPhotosRepository(db);

  return { ...createPhotosService({ ...deps, repo }), ...createResultsService({ ...deps, repo }) };
}
