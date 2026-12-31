import { OWNED_STATUSES, type PurchaseStatus } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { FormProblem } from '~/components/ui/form-problem';
import { usePayment } from '../hooks/use-payment';

/** Back from Stripe: says when the payment has arrived. */
export function PaymentProgress({ purchaseId }: { purchaseId: string }) {
  const { t } = useTranslation('checkout');
  const { status = 'pending', isSlow, problem } = usePayment(purchaseId);

  if (problem) return <FormProblem problem={problem} />;

  return (
    <div role="status" className="flex flex-col gap-2">
      <p className="text-lg font-semibold">{t(`payment.${messageOf(status, isSlow)}`)}</p>
      {isOwned(status) && <p className="text-muted-foreground">{t('ownedSoon')}</p>}
    </div>
  );
}

const isOwned = (status: PurchaseStatus) =>
  (OWNED_STATUSES as readonly PurchaseStatus[]).includes(status);

function messageOf(status: PurchaseStatus, isSlow: boolean) {
  if (status === 'pending') return isSlow ? 'slow' : 'pending';

  return isOwned(status) ? 'paid' : 'failed';
}
