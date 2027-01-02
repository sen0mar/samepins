import {
  addDay,
  addStop,
  changeDay,
  changeDraft,
  changeStop,
  createGuide,
  deleteDay,
  deleteStop,
  discardDraft,
  getGuideEditor,
  listOwnGuides,
  orderDays,
  setGuidePrice,
  setPreviewStops,
  setStopPhotos,
  startDraft,
} from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../../shared/contract';
import type { DaysService } from './days.service';
import type { FactsService } from './facts.service';
import type { OwnGuidesService } from './guides.service';
import type { StopChoicesService } from './stop-choices.service';
import type { StopsService } from './stops.service';

export interface Editor {
  guides: OwnGuidesService;
  facts: FactsService;
  days: DaysService;
  stops: StopsService;
  choices: StopChoicesService;
}

interface OwnRequest {
  params: { id: string };
  user: { id: string };
}

/** Which guide, and who is asking: every query looks for both. */
const keyOf = ({ params, user }: OwnRequest) => ({ id: params.id, sellerId: user.id });

/** The answer of a route that only does something. */
async function done(work: Promise<void>) {
  await work;

  return { status: 'ok' as const };
}

export const editorRoutes = (editor: Editor): ImplementedRoute[] => [
  ...guideRoutes(editor),
  ...dayRoutes(editor),
  ...stopRoutes(editor),
];

const guideRoutes = ({ guides, facts }: Editor): ImplementedRoute[] => [
  implement(listOwnGuides, async ({ user }) => ({ guides: await guides.list(user.id) })),
  implement(createGuide, ({ user, body }) => guides.create(user, body.title)),
  implement(getGuideEditor, (input) => guides.read(keyOf(input))),
  implement(startDraft, (input) => guides.startDraft(keyOf(input))),
  implement(discardDraft, (input) => done(guides.discardDraft(keyOf(input)))),
  implement(setGuidePrice, (input) => done(guides.setPrice(keyOf(input), input.body.priceCents))),
  implement(changeDraft, async (input) => {
    await facts.change(keyOf(input), input.body);

    return guides.readFacts(keyOf(input));
  }),
];

const dayRoutes = ({ days }: Editor): ImplementedRoute[] => [
  // Before the routes with a day's id, which "order" is not.
  implement(orderDays, (input) => done(days.order(keyOf(input), input.body.dayIds))),
  implement(addDay, (input) => days.add(keyOf(input), input.body)),
  implement(changeDay, (input) => days.change(keyOf(input), input.params.dayId, input.body)),
  implement(deleteDay, (input) => done(days.delete(keyOf(input), input.params.dayId))),
];

const stopRoutes = ({ stops, choices }: Editor): ImplementedRoute[] => [
  implement(addStop, (input) => stops.add({ ...input.params, ...keyOf(input) }, input.body)),
  implement(changeStop, (input) => stops.change({ ...input.params, ...keyOf(input) }, input.body)),
  implement(deleteStop, (input) => done(stops.delete({ ...input.params, ...keyOf(input) }))),
  implement(setStopPhotos, (input) =>
    choices.setPhotos({ ...input.params, ...keyOf(input) }, input.body.photoIds),
  ),
  implement(setPreviewStops, (input) => done(choices.setPreview(keyOf(input), input.body.stopIds))),
];
