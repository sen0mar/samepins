import type { Place } from '@samepins/shared';
import type { PlaceQuery, PlaceSearch } from '../../integrations/photon';
import type { RateLimiter } from '../../shared/rate-limit';
import { LIMITS } from './limits';
import { createMemory } from './memory';

export interface Places {
  search: (userId: string, query: PlaceQuery) => Promise<Place[]>;
}

export interface PlacesDeps {
  placeSearch: PlaceSearch;
  limiter: RateLimiter;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The service behind it is free for everyone: we ask it as little as we can. */
export function createPlaces({ placeSearch, limiter }: PlacesDeps): Places {
  const memory = createMemory<Place[]>({ max: 500, keepMs: DAY_MS });

  return {
    search: async (userId, { text, language, near }) => {
      await limiter.check(LIMITS.searchesPerUser, userId);

      const query = { text, language, near: near && roughly(near) };
      const key = JSON.stringify([text.toLowerCase(), language, query.near]);

      return memory.get(key) ?? memory.keep(key, await placeSearch.search(query));
    },
  };
}

/** To about 10 km: enough to put the right town first, and it says little about anyone. */
const roughly = ({ latitude, longitude }: Place['location']): Place['location'] => ({
  latitude: Number(latitude.toFixed(1)),
  longitude: Number(longitude.toFixed(1)),
});
