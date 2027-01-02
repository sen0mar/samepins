import type { Db } from '@samepins/db';
import type { PhotoLinks, PhotosInUse } from '../../photos';
import { createContentRepository } from '../content';
import { createDaysService } from './days.service';
import { createDrafts } from './drafts.service';
import type { Editor } from './editor.routes';
import { createFactsService } from './facts.service';
import { createOwnGuidesService } from './guides.service';
import type { ToEuros } from './money';
import { createDraftRepository } from './repositories/draft.repository';
import { createGuidesRepository } from './repositories/guides.repository';
import { createStopChoicesService } from './stop-choices.service';
import { createStopsService } from './stops.service';

export { editorRoutes, type Editor } from './editor.routes';

export interface EditorDeps {
  db: Db;
  photos: PhotosInUse;
  photoLinks: Pick<PhotoLinks, 'personal'>;
  toEuros: ToEuros;
}

/** Everything a seller does to a guide that isn't published yet (docs/backend/modules.md). */
export function createEditor({ db, ...deps }: EditorDeps): Editor {
  const drafts = createDrafts(createDraftRepository(db));
  const repo = createGuidesRepository(db);

  return {
    guides: createOwnGuidesService({
      ...deps,
      repo,
      drafts,
      content: createContentRepository(db),
    }),
    facts: createFactsService({ ...deps, drafts }),
    days: createDaysService({ ...deps, drafts }),
    stops: createStopsService({ ...deps, drafts }),
    choices: createStopChoicesService({ ...deps, drafts }),
  };
}
