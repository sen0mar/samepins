import type { PurchaseStatus } from '@samepins/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiProblem } from '~/lib/api';
import { describeError } from '~/lib/errors';
import { purchaseQuery } from '../api/viewer-query';

const ASK_EVERY_MS = 1500;

/** After this long, the page says that an email will follow, and asks less often. */
const SLOW_AFTER_MS = 30_000;

const SLOWLY_MS = 10_000;

const isOver = (status: PurchaseStatus | undefined) => status !== undefined && status !== 'pending';

/** Asking again won't help. A lost connection does come back. */
const isRefused = (error: Error | null) =>
  error instanceof ApiProblem && error.status >= 400 && error.status < 500;

/** Waits for a payment: it only counts once Stripe has told our API, a moment after the buyer. */
export function usePayment(purchaseId: string) {
  const [isSlow, setIsSlow] = useState(false);
  const { data, error } = useQuery({
    ...purchaseQuery(purchaseId),
    refetchInterval: ({ state }) => {
      if (isOver(state.data?.status) || isRefused(state.error)) return false;

      return isSlow ? SLOWLY_MS : ASK_EVERY_MS;
    },
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsSlow(true);
    }, SLOW_AFTER_MS);

    return () => {
      clearTimeout(timer);
    };
  }, []);

  const problem = isRefused(error) ? describeError(error) : undefined;

  return { status: data?.status, isSlow, problem };
}
