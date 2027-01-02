import { queryOptions } from '@tanstack/react-query';
import { ApiProblem, browserApi } from '~/lib/api';

const HOUR_MS = 60 * 60 * 1000;

const MOST_RETRIES = 2;

/** An answer that stays the same however often we ask, such as "not yours". */
export const isRefused = (error: Error | null): error is ApiProblem =>
  error instanceof ApiProblem && error.status >= 400 && error.status < 500;

const retry = (failures: number, error: Error) => !isRefused(error) && failures < MOST_RETRIES;

export const libraryQuery = queryOptions({
  queryKey: ['library'],
  queryFn: () => browserApi('get', '/api/v1/library'),
  retry,
});

/** What was bought never changes. Only the links to its photos do, once an hour. */
export const libraryGuideQuery = (code: string) =>
  queryOptions({
    queryKey: ['library', code],
    queryFn: () => browserApi('get', '/api/v1/library/guides/:code', { params: { code } }),
    staleTime: HOUR_MS,
    retry,
  });

export const purchaseQuery = (id: string) =>
  queryOptions({
    queryKey: ['purchase', id],
    queryFn: () => browserApi('get', '/api/v1/purchases/:id', { params: { id } }),
    staleTime: 0,
    // It is asked again and again anyway.
    retry: false,
  });
