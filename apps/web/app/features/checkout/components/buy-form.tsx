import { zodResolver } from '@hookform/resolvers/zod';
import type { GuidePreview, GuideViewer, Language } from '@samepins/shared';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { FormProblem } from '~/components/ui/form-problem';
import { formatMoney } from '~/lib/format';
import { buySchema, ELSEWHERE } from '../api/buy-schema';
import { useStartCheckout } from '../hooks/use-start-checkout';
import { ResidenceField } from './residence-field';
import { WaiverField } from './waiver-field';

export interface BuyFormProps {
  guide: GuidePreview;
  viewer: GuideViewer;
  language: Language;
  leaveFor: (url: string) => void;
}

/** The last step before Stripe: the price, and what the buyer agrees to. */
export function BuyForm({ guide, viewer, language, leaveFor }: BuyFormProps) {
  const { t } = useTranslation('checkout');
  const asksCountry = viewer.blockReason === 'residence_missing';
  const { code, title, priceCents } = guide;
  const { submit, submitting, problem } = useStartCheckout({ code, viewer, language, leaveFor });
  const { register, handleSubmit, formState, control } = useForm({
    resolver: zodResolver(buySchema(asksCountry)),
  });
  const isElsewhere = (useWatch({ control, name: 'country' }) as string | undefined) === ELSEWHERE;
  const { country, accepted } = formState.errors;
  const countryError = isElsewhere ? t('notInCountry') : country && t('country.missing');

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      {viewer.isTest && <TestNotice />}

      <div className="flex flex-col gap-1">
        <p lang={guide.language} className="font-semibold wrap-anywhere">
          {title}
        </p>
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">{t('total')}</span>
          <strong className="text-2xl font-extrabold">
            {formatMoney(priceCents, 'EUR', language)}
          </strong>
        </p>
        <p className="text-sm text-muted-foreground">{t('online')}</p>
      </div>

      {asksCountry && (
        <ResidenceField
          registration={register('country')}
          language={language}
          error={countryError}
        />
      )}
      <WaiverField
        text={viewer.waiverText}
        registration={register('accepted')}
        isMissing={Boolean(accepted)}
      />

      <FormProblem problem={problem} />
      <Button type="submit" size="lg" disabled={submitting || isElsewhere}>
        {submitting ? t('paying') : t('pay')}
      </Button>
    </form>
  );
}

/** Until the launch no money is real, and nobody should type their own card. */
function TestNotice() {
  const { t } = useTranslation('checkout');

  return (
    <aside className="rounded-lg border-2 border-dashed border-input p-4">
      <p className="font-semibold">{t('test.title')}</p>
      <p>{t('test.body')}</p>
    </aside>
  );
}
