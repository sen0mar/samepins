import type { GuidePreview } from '@samepins/shared';
import { Globe, Info, Zap, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CARD } from '~/components/ui/card';
import { cn } from '~/lib/utils';
import { formatMoney } from '~/lib/format';
import { usePageLanguage } from '../use-page-language';

/** The price and its conditions, on a wide screen. Phones have the bar. */
export function PriceCard({ guide }: { guide: GuidePreview }) {
  const { t } = useTranslation('preview');
  const language = usePageLanguage();
  const days = t('days', { count: guide.lengthDays });
  const stops = t('stops', { count: guide.stopCount });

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

      <p className="rounded-full bg-secondary px-5 py-3 text-center font-semibold text-secondary-foreground">
        {t('price.soon')}
      </p>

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
