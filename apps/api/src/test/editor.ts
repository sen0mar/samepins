import { ROLES } from '@samepins/db';
import type { EditorDay, EditorStop, GuideDraft } from '@samepins/shared';
import { askToSend, cleaned } from './photos';
import { newMember, type TestApp, type Visitor } from './sign-in-app';

export const VIEWPOINT = {
  name: 'Miradouro da Graça',
  category: 'see',
  location: { latitude: 38.7165, longitude: -9.1314 },
  city: 'Lisbon',
  country: 'PT',
};

/** A seller at work on one guide. */
export interface Desk {
  visitor: Visitor;
  guideId: string;
  /** The address of something of the guide, e.g. `draft/days`. */
  at: (path: string) => string;
  /** The guide as the editor opens it. */
  read: () => Promise<GuideDraft>;
  addDay: (day?: object) => Promise<EditorDay>;
  addStop: (dayId: string, change?: object) => Promise<EditorStop>;
  /** A photo of this seller, ready to be shown. */
  addPhoto: () => Promise<string>;
}

/** Starts a guide for someone: a new member, unless one is given. */
export async function newDesk(app: TestApp, member?: Visitor): Promise<Desk> {
  const visitor = member ?? (await newMember(app)).visitor;
  const { id: guideId } = (await visitor.post('/api/v1/guides').send({}).expect(200))
    .body as GuideDraft;
  const at = (path: string) => `/api/v1/guides/${guideId}/${path}`;

  return {
    visitor,
    guideId,
    at,
    read: async () => (await visitor.get(at('editor'))).body as GuideDraft,
    addDay: async (day = {}) =>
      (await visitor.post(at('draft/days')).send(day).expect(200)).body as EditorDay,
    addStop: async (dayId, change = {}) =>
      (
        await visitor
          .post(at(`draft/days/${dayId}/stops`))
          .send({ ...VIEWPOINT, ...change })
          .expect(200)
      ).body as EditorStop,
    addPhoto: async () => {
      const { photoId } = (await askToSend(visitor)).body as { photoId: string };
      await app.readPhotoResult(cleaned(photoId));

      return photoId;
    },
  };
}

/** Fills in what a guide needs, and puts it on sale: the route for that is build step 4.4. */
export async function publish({ database }: TestApp, desk: Desk): Promise<void> {
  const { days } = await desk.read();
  if (days.length === 0) await desk.addDay();
  await desk.visitor.patch(desk.at('draft')).send({
    title: 'Three days in Lisbon',
    summary: 'Hills, trams and custard tarts.',
    countries: ['PT'],
    travelMonth: 5,
    travelYear: 2026,
    budget: { amountMinor: 30_000, currency: 'EUR' },
    coverPhotoId: await desk.addPhoto(),
  });

  await database.query(
    ROLES.owner,
    `WITH version AS (
       UPDATE app.guide_versions SET state = 'published' WHERE guide_id = $1 AND state = 'draft'
       RETURNING id, guide_id
     )
     UPDATE app.guides SET status = 'published', price_cents = 1500, current_version_id = version.id
     FROM version WHERE guides.id = version.guide_id`,
    [desk.guideId],
  );
}

/** What an answer says: its status, and its code if it is a refusal. */
export const refusalOf = ({ status, body }: { status: number; body: unknown }) => [
  status,
  (body as { code?: string }).code,
];
