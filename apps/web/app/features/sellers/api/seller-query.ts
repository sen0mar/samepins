import { getSeller } from '@samepins/shared';
import { queryOptions } from '@tanstack/react-query';
import { browserApi } from '~/lib/api';

/** How far the person is with selling. Always asked again: Stripe can change it at any time. */
export const sellerQuery = queryOptions({
  queryKey: ['seller'],
  queryFn: () => browserApi(getSeller),
  staleTime: 0,
  retry: false,
});
