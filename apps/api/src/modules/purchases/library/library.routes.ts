import { getLibrary, getLibraryGuide } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../../shared/contract';
import type { LibraryService } from './library.service';

export function libraryRoutes(library: LibraryService): ImplementedRoute[] {
  return [
    implement(getLibrary, async ({ user }) => ({ guides: await library.list(user) })),
    implement(getLibraryGuide, ({ params, user }) => library.read(user, params.code)),
  ];
}
