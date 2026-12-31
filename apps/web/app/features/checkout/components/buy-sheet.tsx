import type { Resources } from '@samepins/i18n';
import type { GuidePreview, Language } from '@samepins/shared';
import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { useResources } from '~/lib/i18n';
import { BuySteps } from './buy-steps';
import { PaymentProgress } from './payment-progress';

export interface BuySheetProps {
  guide: GuidePreview;
  language: Language;
  /** Its own words, which the page didn't bring. */
  texts: Pick<Resources, 'checkout'>;
  /** Back from paying: wait for that purchase. */
  purchaseId: string | null;
  onClose: () => void;
  /** Leaves our site for a page of Stripe. */
  leaveFor?: (url: string) => void;
}

/**
 * Buying a guide (docs/frontend/ux-flows.md "Preview → buy"): from below on phones, a dialog from
 * 640 px on. The browser's own `<dialog>` keeps the focus inside and closes with Escape.
 */
export function BuySheet(props: BuySheetProps) {
  const { guide, language, texts, purchaseId, onClose, leaveFor = goTo } = props;
  useResources(texts);
  const { t } = useTranslation('checkout');
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      closedby="any"
      aria-labelledby="buy-title"
      onClose={onClose}
      className="mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-card-foreground shadow-sheet backdrop:bg-black/50 motion-safe:animate-sheet-up sm:m-auto sm:max-w-md sm:rounded-xl sm:p-6"
    >
      <div className="flex flex-col gap-5">
        <header className="flex items-start justify-between gap-3">
          <h2 id="buy-title" className="pt-1.5 text-xl">
            {t(purchaseId ? 'payment.title' : 'title')}
          </h2>
          <Button
            variant="ghost"
            size="compact"
            aria-label={t('close')}
            onClick={() => {
              dialog.current?.close();
            }}
          >
            <X aria-hidden="true" className="size-5" />
          </Button>
        </header>

        {purchaseId ? (
          <PaymentProgress purchaseId={purchaseId} />
        ) : (
          <BuySteps guide={guide} language={language} leaveFor={leaveFor} />
        )}
      </div>
    </dialog>
  );
}

function goTo(url: string): void {
  window.location.assign(url);
}
