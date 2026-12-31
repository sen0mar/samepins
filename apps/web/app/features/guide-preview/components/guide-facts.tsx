import type { GuidePreview } from '@samepins/shared';
import { CalendarDays, Clock, Wallet, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '~/lib/utils';
import { formatMoney, formatMonth } from '~/lib/format';
import { usePageLanguage } from '../use-page-language';

/** How long, when, and what the trip cost. */
export function GuideFacts({ guide }: { guide: GuidePreview }) {
  const { t } = useTranslation('preview');
  const language = usePageLanguage();
  const { lengthDays, travelMonth, travelYear, budget, hasBudgetTips } = guide;
  const amount =
    budget.eurCents === null
      ? formatMoney(budget.amountMinor, budget.currency, language)
      : `≈ ${formatMoney(budget.eurCents, 'EUR', language)}`;

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-[auto_auto_1fr]">
      <Fact icon={Clock} name={t('facts.length')}>
        {t('days', { count: lengthDays })}
      </Fact>
      <Fact icon={CalendarDays} name={t('facts.travelled')}>
        {formatMonth(travelMonth, travelYear, language)}
      </Fact>
      <Fact icon={Wallet} name={t('facts.budget')} className="col-span-2 sm:col-span-1">
        {t('facts.perPerson', { amount })}
        <small className="mt-1 block text-sm font-medium text-muted-foreground">
          {t('facts.noFlights')}
          {hasBudgetTips && ` · ${t('facts.tips')}`}
        </small>
      </Fact>
    </dl>
  );
}

interface FactProps {
  icon: LucideIcon;
  name: string;
  children: ReactNode;
  className?: string;
}

function Fact({ icon: Icon, name, children, className }: FactProps) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-lg border bg-card p-4', className)}>
      <dt className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
        <Icon aria-hidden="true" className="size-4" />
        {name}
      </dt>
      <dd className="text-xl font-extrabold">{children}</dd>
    </div>
  );
}
