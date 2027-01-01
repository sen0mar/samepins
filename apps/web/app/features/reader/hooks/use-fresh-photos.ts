import { useQueryClient } from '@tanstack/react-query';
import type { SyntheticEvent } from 'react';
import { libraryGuideQuery } from '../api/library-queries';

/** A photo that fails with links this young is broken: asking for new ones won't help. */
const YOUNG_MS = 60_000;

/**
 * Links to photos stop working after 12 hours, and a traveller keeps the page open for days. For
 * `onErrorCapture` around the photos: when one fails, asks for the guide again, with new links.
 */
export function useFreshPhotos(code: string) {
  const queryClient = useQueryClient();

  return ({ target }: SyntheticEvent) => {
    if (!(target instanceof HTMLImageElement)) return;

    const { queryKey } = libraryGuideQuery(code);
    const askedAt = queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0;
    if (Date.now() - askedAt < YOUNG_MS) return;

    void queryClient.refetchQueries({ queryKey, exact: true }, { cancelRefetch: false });
  };
}
