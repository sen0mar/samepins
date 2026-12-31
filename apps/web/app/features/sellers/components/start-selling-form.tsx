import { zodResolver } from '@hookform/resolvers/zod';
import type { Language, Me } from '@samepins/shared';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { CARD } from '~/components/ui/card';
import { FormProblem } from '~/components/ui/form-problem';
import { startSellingSchema } from '../api/form-schema';
import { useStartSelling } from '../hooks/use-start-selling';
import { AgreementField } from './agreement-field';
import { BirthDateField } from './birth-date-field';
import { CountryField } from './country-field';
import { SellerTypeField } from './seller-type-field';

export interface StartSellingFormProps {
  me: Me;
  language: Language;
  leaveFor: (url: string) => void;
}

/** What we need before Stripe takes over: the age, who sells, the country, and the accepted agreement. */
export function StartSellingForm({ me, language, leaveFor }: StartSellingFormProps) {
  const { t } = useTranslation('sell');
  const asksBirthDate = me.isAdult === null;
  const { submit, submitting, agreement, isRefusedDate, problem } = useStartSelling({
    me,
    language,
    leaveFor,
  });
  const { register, handleSubmit, formState, control } = useForm({
    resolver: zodResolver(startSellingSchema(asksBirthDate)),
    defaultValues: { birthDate: '' },
  });
  const { birthDate, sellerType, country, accepted } = formState.errors;
  const isBusiness = useWatch({ control, name: 'sellerType' }) === 'business';

  return (
    <form noValidate className={CARD} onSubmit={(event) => void handleSubmit(submit)(event)}>
      <h2 className="text-xl">{t('form.title')}</h2>
      {asksBirthDate && (
        <BirthDateField
          registration={register('birthDate')}
          isWrong={Boolean(birthDate) || isRefusedDate}
        />
      )}
      <SellerTypeField
        registration={register('sellerType')}
        isBusiness={isBusiness}
        isMissing={Boolean(sellerType)}
      />
      <CountryField
        registration={register('country')}
        language={language}
        isMissing={Boolean(country)}
      />
      <AgreementField
        text={agreement}
        registration={register('accepted')}
        isMissing={Boolean(accepted)}
      />

      <FormProblem problem={problem} />
      <Button type="submit" size="lg" disabled={submitting || isBusiness || !agreement}>
        {submitting ? t('form.submitting') : t('form.submit')}
      </Button>
    </form>
  );
}
