import { searchPlaces } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { Places } from './places.service';

export const placesRoutes = (places: Places): ImplementedRoute[] => [
  implement(searchPlaces, async ({ user, query: { q, lang, near } }) => ({
    places: await places.search(user.id, { text: q, language: lang, near }),
  })),
];
