import type { DraftFacts, GuideDraft, GuideSummary, Me } from '@samepins/shared';
import type { PhotoLinks, PhotosInUse } from '../../photos';
import type { ContentRepository } from '../content';
import { notFound, type Drafts } from './drafts.service';
import { newGuideCode } from './guide-code';
import type { GuideKey } from './repositories/draft.repository';
import type { GuidesRepository, OwnGuideRow } from './repositories/guides.repository';
import { toDraftFacts, toEditorPhoto, toEditorStop, toSummary } from './to-draft';

export interface OwnGuidesService {
  /** The last changed first. */
  list: (sellerId: string) => Promise<GuideSummary[]>;
  /** Starts a guide in the seller's language. */
  create: (seller: Me, title?: string) => Promise<GuideDraft>;
  /** The draft, or the live version if there is none. */
  read: (key: GuideKey) => Promise<GuideDraft>;
  /** The same without its days. */
  readFacts: (key: GuideKey) => Promise<DraftFacts>;
  /** Starts changing a live guide, on a copy of it. */
  startDraft: (key: GuideKey) => Promise<GuideDraft>;
  /** A guide that was never published goes with its draft. */
  discardDraft: (key: GuideKey) => Promise<void>;
  setPrice: (key: GuideKey, priceCents: number) => Promise<void>;
}

export interface OwnGuidesDeps {
  repo: GuidesRepository;
  content: ContentRepository;
  drafts: Drafts;
  photos: PhotosInUse;
  photoLinks: Pick<PhotoLinks, 'personal'>;
}

export function createOwnGuidesService(deps: OwnGuidesDeps): OwnGuidesService {
  const { repo, content, drafts, photos } = deps;
  const { personal } = deps.photoLinks;

  const findCovers = async (rows: OwnGuideRow[]) => {
    const ids = rows.flatMap(({ version }) => version.coverPhotoId ?? []);
    const covers = new Map((await content.findPhotos(ids)).map((photo) => [photo.id, photo]));

    return ({ version }: OwnGuideRow) => {
      const cover = covers.get(version.coverPhotoId ?? '');

      return cover ? toEditorPhoto(cover, personal) : null;
    };
  };

  const findGuide = async ({ id, sellerId }: GuideKey) => {
    const [row] = await repo.findOwn(sellerId, id);
    if (!row) throw notFound('guide');

    return { versionId: row.version.id, facts: toDraftFacts(row, (await findCovers([row]))(row)) };
  };

  const read = async (key: GuideKey) => {
    const { versionId, facts } = await findGuide(key);

    return { ...facts, days: await readDays(versionId, content, personal) };
  };

  return {
    read,
    readFacts: async (key) => (await findGuide(key)).facts,

    list: async (sellerId) => {
      const rows = await repo.findOwn(sellerId);
      const coverOf = await findCovers(rows);

      return rows
        .map((row) => toSummary(row, coverOf(row)))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    create: async ({ id: sellerId, isDemo, locale }, title) => {
      const guide = { code: newGuideCode(), sellerId, isDemo, language: locale, title };

      return read({ id: await repo.insert(guide), sellerId });
    },

    startDraft: async (key) => {
      if (!(await repo.startDraft(key))) throw notFound('guide');

      return read(key);
    },

    discardDraft: async (key) => {
      if (!(await repo.deleteDraft(key, photos.letGo))) await drafts.explainMissing(key);
    },

    setPrice: async (key, priceCents) => {
      if (!(await repo.setPrice(key, priceCents))) throw notFound('guide');
    },
  };
}

async function readDays(
  versionId: string,
  content: ContentRepository,
  linksOf: PhotoLinks['personal'],
): Promise<GuideDraft['days']> {
  const [days, stops, photos] = await Promise.all([
    content.findDays(versionId),
    content.findStops(versionId, { onlyFree: false }),
    content.findStopPhotos(versionId),
  ]);
  const stopsByDay = Map.groupBy(stops, ({ stop }) => stop.dayId);
  const photosByStop = Map.groupBy(photos, ({ stopId }) => stopId);

  return days.map((day) => ({
    ...day,
    stops: (stopsByDay.get(day.id) ?? []).map(({ stop }) =>
      toEditorStop(stop, photosByStop.get(stop.id) ?? [], linksOf),
    ),
  }));
}
