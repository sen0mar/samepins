import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { FormProblem } from '~/components/ui/form-problem';
import { describeError } from '~/lib/errors';
import { isRefused, libraryGuideQuery } from '../api/library-queries';
import { GuidePageLink } from './guide-page-link';
import { PaymentProgress } from './payment-progress';
import { Reader } from './reader';

export interface ReaderPageProps {
  code: string;
  /** The emergency switch of the map. */
  mapStyleUrl?: string | undefined;
}

/**
 * A bought guide (docs/frontend/ux-flows.md "Reader"). The API decides at every request who gets it.
 * With `?purchase=<id>`, back from paying, it waits until the payment has arrived.
 */
export function ReaderPage({ code, mapStyleUrl }: ReaderPageProps) {
  const { t } = useTranslation('library');
  const purchaseId = new URLSearchParams(useLocation().search).get('purchase');
  const { data: guide, error, refetch } = useQuery(libraryGuideQuery(code));
  const [hasArrived, setHasArrived] = useState(false);

  // Once: a purchase can be paid and still not open its guide, when that was taken down since.
  const lookAgain = useCallback(() => {
    setHasArrived(true);
    void refetch();
  }, [refetch]);

  if (guide) {
    return (
      <>
        {purchaseId && (
          <p role="status" className="mb-6 rounded-lg bg-secondary p-4 font-semibold">
            {t('payment.paid')}
          </p>
        )}
        <Reader guide={guide} mapStyleUrl={mapStyleUrl} />
      </>
    );
  }

  if (!error) return <p role="status">{t('loading')}</p>;
  if (!isRefused(error) || error.status !== 404) {
    return <FormProblem problem={describeError(error)} />;
  }
  if (purchaseId && !hasArrived) {
    return <PaymentProgress purchaseId={purchaseId} code={code} onArrived={lookAgain} />;
  }

  return <NotYours code={code} />;
}

/** Nobody learns here whether such a guide exists. */
function NotYours({ code }: { code: string }) {
  const { t } = useTranslation('library');

  return (
    <div className="flex max-w-prose flex-col items-start gap-4">
      <h1 className="text-2xl">{t('notYours.title')}</h1>
      <p className="text-muted-foreground">{t('notYours.body')}</p>
      <GuidePageLink code={code} />
    </div>
  );
}
