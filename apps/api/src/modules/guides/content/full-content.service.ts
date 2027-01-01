import type { FullGuide, GuideFacts } from '@samepins/shared';
import type { PhotoLinks } from '../../photos';
import type { ContentRepository, VersionRow } from './content.repository';
import { toFacts, toPhoto, toStops } from './to-answer';

type FactsOfVersion = Omit<GuideFacts, 'code' | 'language'>;

export interface GuideContents {
  /**
   * Everything a version holds, with links to all its photos. Checks nobody: only for a buyer whose
   * purchase the caller has just looked up.
   */
  readAll: (
    versionId: string,
  ) => Promise<FactsOfVersion & Pick<FullGuide, 'generalTips' | 'budgetTips' | 'days'>>;
  /** What each of these versions is about, with its cover. */
  factsOf: (versionIds: string[]) => Promise<Map<string, FactsOfVersion>>;
}

export interface GuideContentsDeps {
  repo: ContentRepository;
  photoLinks: Pick<PhotoLinks, 'forBuyer'>;
}

export function createGuideContentsService(deps: GuideContentsDeps): GuideContents {
  const { repo, photoLinks } = deps;
  const { forBuyer } = photoLinks;

  const withCovers = async (versions: VersionRow[]) => {
    const coverIds = versions.flatMap(({ coverPhotoId }) => coverPhotoId ?? []);
    const covers = new Map((await repo.findPhotos(coverIds)).map((photo) => [photo.id, photo]));

    return versions.map((version) => {
      const cover = covers.get(version.coverPhotoId ?? '');

      return { ...version, ...toFacts(version), cover: cover ? toPhoto(cover, forBuyer) : null };
    });
  };

  return {
    readAll: async (versionId) => {
      const [versions, days, rows, photos] = await Promise.all([
        repo.findVersions([versionId]).then(withCovers),
        repo.findDays(versionId),
        repo.findStops(versionId, { onlyFree: false }),
        repo.findStopPhotos(versionId),
      ]);
      const [version] = versions;
      if (!version) throw new Error(`No version ${versionId}`);

      const stops = toStops(rows, photos, forBuyer);

      return {
        ...version,
        days: days.map((day) => ({
          ...day,
          stops: stops.filter((stop) => stop.day === day.number).map(({ stop }) => stop),
        })),
      };
    },

    factsOf: async (versionIds) => {
      const versions = await withCovers(await repo.findVersions(versionIds));

      return new Map(versions.map((version) => [version.id, version]));
    },
  };
}
