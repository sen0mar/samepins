import { useTranslation } from 'react-i18next';
import { BuyButton } from '~/features/checkout';
import { formatMoney } from '~/lib/format';
import { usePageLanguage } from '../use-page-language';

/** The price and its conditions on a phone, always in view. Wide screens have the card. */
export function BuyBar({ priceCents }: { priceCents: number }) {
  const { t } = useTranslation('preview');
  const language = usePageLanguage();

  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-9 flex flex-col gap-1 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-card-foreground min-[900px]:hidden">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <strong className="text-2xl font-extrabold">
            {formatMoney(priceCents, 'EUR', language)}
          </strong>
          <span className="text-xs text-muted-foreground">{t('price.vat')}</span>
        </p>
        <BuyButton size="lg" />
      </div>
      <p className="text-xs text-muted-foreground">
        {t('price.instant')} · {t('price.online')} · {t('price.final')}
      </p>
    </div>
  );
}
