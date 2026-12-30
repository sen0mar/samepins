import type { SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { useConsent } from '../hooks/use-consent';
import { useSubmit } from '../hooks/use-submit';
import { ConsentField } from './consent-field';
import { FormProblem } from './form-problem';

export interface FinishFormProps {
  onAccept: () => Promise<void>;
  onSubmit: () => Promise<void>;
}

/** For an account without a profile (`PROFILE_INCOMPLETE`): the consent is what is missing. */
export function FinishForm({ onAccept, onSubmit }: FinishFormProps) {
  const { t } = useTranslation('auth');
  const { problem: consentProblem, ...consent } = useConsent(onAccept);
  const { submit, submitting, problem } = useSubmit(onSubmit);

  const finish = (event: SyntheticEvent) => {
    event.preventDefault();
    void submit();
  };

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={finish}>
      <h2 className="text-xl">{t('finish.title')}</h2>
      <p>{t('finish.body')}</p>
      <ConsentField id="finish-consent" {...consent} />

      <FormProblem problem={consentProblem ?? problem} />
      <Button type="submit" size="lg" disabled={!consent.accepted || submitting}>
        {t('finish.submit')}
      </Button>
    </form>
  );
}
