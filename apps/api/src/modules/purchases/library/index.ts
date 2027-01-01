import type { Db } from '@samepins/db';
import { createLibraryRepository } from './library.repository';
import {
  createLibraryService,
  type LibraryService,
  type LibraryServiceDeps,
} from './library.service';

export { libraryRoutes } from './library.routes';

export const createLibrary = ({
  db,
  ...deps
}: Omit<LibraryServiceDeps, 'repo'> & { db: Db }): LibraryService =>
  createLibraryService({ ...deps, repo: createLibraryRepository(db) });
