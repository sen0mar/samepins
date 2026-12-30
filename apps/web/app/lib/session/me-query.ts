import { getMe } from '@samepins/shared';
import { queryOptions } from '@tanstack/react-query';
import { browserApi } from '~/lib/api';

/** Who is signed in. Fails with a 401 when nobody is: ask only if `useHasSignedIn`. */
export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: () => browserApi(getMe),
  retry: false,
});
