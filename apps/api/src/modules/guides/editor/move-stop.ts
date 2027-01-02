import { GUIDE_LIMITS } from '@samepins/shared';
import { guideFull, notFound } from './drafts.service';
import type { OpenDraft } from './repositories/draft.repository';

export interface Place {
  dayId: string;
  /** From 1 on. Undefined: at the end. */
  position?: number | undefined;
}

interface Move {
  stopId: string;
  from: string;
  to: Place;
}

/** Puts a stop at its new place, and numbers the stops of both days again. */
export async function moveStop({ days, stops }: OpenDraft, { stopId, from, to }: Move) {
  if (!(await days.findIds()).includes(to.dayId)) throw notFound('day');

  const others = (await stops.findIds(to.dayId)).filter((id) => id !== stopId);
  if (others.length >= GUIDE_LIMITS.stopsPerDay) throw guideFull('stops on this day');

  const index = to.position ? to.position - 1 : others.length;
  const wanted = others.toSpliced(index, 0, stopId);

  if (to.dayId !== from) await stops.update(stopId, { dayId: to.dayId });
  await stops.order(wanted);
  if (to.dayId !== from) await stops.order(await stops.findIds(from));
}
