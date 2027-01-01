import type { GuideFacts } from '@samepins/shared';
import { CalendarDays, Clock, Wallet, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '~/lib/utils';
import { formatMoney, formatMonth } from '~/lib/format';
import { usePageLanguage } from '~/lib/i18n';

export interface TripFactsProps {
  trip: Pick<GuideFacts, 'lengthDays' | 'travelMonth' | 'travelYear' | 'budget'>;
  /** Said next to the budget. */
  budgetNote?: string | undefined;
}

/** How long, when, and what the trip cost: in one row where there is room for it. */
export function TripFacts({ trip, budgetNote }: TripFactsProps) {
  const { t } = useTranslation('itinerary');
  const language = usePageLanguage();
  const { lengthDays, travelMonth, travelYear, budget } = trip;
  const amount =
    budget.eurCents === null
      ? formatMoney(budget.amountMinor, budget.currency, language)
      : `≈ ${formatMoney(budget.eurCents, 'EUR', language)}`;

  return (
    <div className="@container">
      <dl className="grid grid-cols-2 gap-3 @lg:grid-cols-[auto_auto_1fr]">
        <Fact icon={Clock} name={t('facts.length')}>
          {t('days', { count: lengthDays })}
        </Fact>
        <Fact icon={CalendarDays} name={t('facts.travelled')}>
          {formatMonth(travelMonth, travelYear, language)}
        </Fact>
        <Fact icon={Wallet} name={t('facts.budget')} className="col-span-2 @lg:col-span-1">
          {t('facts.perPerson', { amount })}
          <small className="mt-1 block text-sm font-medium text-muted-foreground">
            {t('facts.noFlights')}
            {budgetNote && ` · ${budgetNote}`}
          </small>
        </Fact>
      </dl>
    </div>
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
