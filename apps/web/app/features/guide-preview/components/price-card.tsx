import type { GuidePreview } from '@samepins/shared';
import { Globe, Info, Zap, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CARD } from '~/components/ui/card';
import { BuyButton } from '~/features/checkout';
import { cn } from '~/lib/utils';
import { formatMoney } from '~/lib/format';
import { usePageLanguage } from '~/lib/i18n';

/** The price and its conditions, on a wide screen. Phones have the bar. */
export function PriceCard({ guide }: { guide: GuidePreview }) {
  const { t } = useTranslation(['preview', 'itinerary']);
  const language = usePageLanguage();
  const days = t('itinerary:days', { count: guide.lengthDays });
  const stops = t('itinerary:stops', { count: guide.stopCount });

  const conditions: [LucideIcon, string][] = [
    [Zap, t('price.access', { days, stops })],
    [Globe, t('price.online')],
    [Info, t('price.final')],
  ];

  return (
    <section aria-label={t('price.label')} className={cn(CARD, 'max-[899px]:hidden')}>
      <p className="flex items-baseline gap-2.5">
        <strong className="text-4xl font-extrabold">
          {formatMoney(guide.priceCents, 'EUR', language)}
        </strong>
        <span className="text-muted-foreground">{t('price.vat')}</span>
      </p>

      <BuyButton size="xl" />

      <ul className="flex flex-col gap-2.5 text-sm">
        {conditions.map(([Icon, text]) => (
          <li key={text} className="flex gap-2.5">
            <Icon aria-hidden="true" className="mt-px size-4.5 shrink-0 text-primary" />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
