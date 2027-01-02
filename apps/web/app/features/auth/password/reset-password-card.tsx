import { RESET_LINK_MINUTES } from '@samepins/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { CARD } from '~/components/ui/card';
import { ApiProblem, browserApi } from '~/lib/api';
import { forgetSignedIn } from '~/lib/session';
import { NewPasswordForm } from './new-password-form';
import { StepHeading } from './step-heading';

export interface ResetPasswordCardProps {
  /** From the emailed link. */
  token: string | null;
  signInPath: string;
  /** Where a new link can be asked for. */
  forgotPath: string;
}

/** What an emailed link opens. No bot check here: this page loads nothing from other sites. */
export function ResetPasswordCard({ token, signInPath, forgotPath }: ResetPasswordCardProps) {
  const { t } = useTranslation('auth');
  // By token, so that another link opened in the same tab starts afresh.
  const [ended, setEnded] = useState<{ token: string; how: 'done' | 'expired' }>();
  const how = token && ended?.token === token ? ended.how : undefined;

  if (!token || how === 'expired') {
    return (
      <div className={CARD}>
        <StepHeading>{t('reset.expiredTitle')}</StepHeading>
        <p>{t('reset.expired', { minutes: RESET_LINK_MINUTES })}</p>
        <Button asChild size="lg">
          <a href={forgotPath}>{t('reset.again')}</a>
        </Button>
      </div>
    );
  }

  if (how === 'done') {
    return (
      <div className={CARD}>
        <StepHeading>{t('reset.doneTitle')}</StepHeading>
        <p>{t('reset.done')}</p>
        <Button asChild size="lg">
          <a href={signInPath}>{t('signIn')}</a>
        </Button>
      </div>
    );
  }

  const choose = async (newPassword: string) => {
    try {
      await browserApi('post', '/api/auth/reset-password', { body: { token, newPassword } });
    } catch (error) {
      if (!(error instanceof ApiProblem) || error.code !== 'INVALID_RESET_LINK') throw error;

      setEnded({ token, how: 'expired' });
      return;
    }

    forgetSignedIn();
    setEnded({ token, how: 'done' });
  };

  return (
    <div className={CARD}>
      <NewPasswordForm onSubmit={choose} />
    </div>
  );
}
