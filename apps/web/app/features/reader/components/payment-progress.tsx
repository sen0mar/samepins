import type { PurchaseStatus } from '@samepins/shared';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FormProblem } from '~/components/ui/form-problem';
import { usePayment } from '../hooks/use-payment';
import { GuidePageLink } from './guide-page-link';

export interface PaymentProgressProps {
  purchaseId: string;
  /** Of the guide. */
  code: string;
  /** The payment has arrived: time to ask for the guide again. */
  onArrived: () => void;
}

/** Back from Stripe: waits for the payment, or says that there was none. */
export function PaymentProgress({ purchaseId, code, onArrived }: PaymentProgressProps) {
  const { t } = useTranslation('library');
  const { status = 'pending', isSlow, problem } = usePayment(purchaseId);
  const hasArrived = status !== 'pending' && status !== 'expired';

  useEffect(() => {
    if (hasArrived) onArrived();
  }, [hasArrived, onArrived]);

  if (problem) return <FormProblem problem={problem} />;

  return (
    <div className="flex flex-col items-start gap-4">
      <p role="status" className="text-lg font-semibold">
        {t(messageOf(status, isSlow))}
      </p>
      {status === 'expired' && <GuidePageLink code={code} />}
    </div>
  );
}

function messageOf(status: PurchaseStatus, isSlow: boolean) {
  if (status === 'expired') return 'payment.failed';
  if (status !== 'pending') return 'loading';

  return isSlow ? 'payment.slow' : 'payment.pending';
}
