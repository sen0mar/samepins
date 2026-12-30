import { RESET_LINK_MINUTES } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { StepHeading } from './step-heading';

/** "If an account exists…": it never says whether one does. */
export function LinkSent({ email }: { email: string }) {
  const { t } = useTranslation('auth');

  return (
    <>
      <StepHeading>{t('forgot.sentTitle')}</StepHeading>
      <p className="wrap-anywhere">{t('forgot.sent', { email, minutes: RESET_LINK_MINUTES })}</p>
      <p>{t('code.spam')}</p>
    </>
  );
}
