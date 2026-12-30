import { RESET_LINK_MINUTES, requestPasswordReset, type Language } from '@samepins/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { browserApi } from '~/lib/api';
import { useBotCheck } from '~/lib/turnstile';
import { FormProblem } from '../components/form-problem';
import { useSubmit } from '../hooks/use-submit';

export interface EmailLinkButtonProps {
  /** The address of the account: the link goes nowhere else. */
  email: string;
  language: Language;
  siteKey: string;
  label: string;
}

/** Emails the signed-in person a link to choose a password. */
export function EmailLinkButton({ email, language, siteKey, label }: EmailLinkButtonProps) {
  const { t } = useTranslation('auth');
  const { containerRef, getToken } = useBotCheck(siteKey, language);
  const [isSent, setIsSent] = useState(false);
  const { submit, submitting, problem } = useSubmit(async () => {
    const captchaToken = await getToken();
    await browserApi(requestPasswordReset, { body: { email, captchaToken } });
    setIsSent(true);
  });

  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        type="button"
        variant="outline"
        disabled={submitting}
        onClick={() => {
          void submit();
        }}
      >
        {submitting ? t('forgot.submitting') : label}
      </Button>
      <p role="status" className="wrap-anywhere empty:hidden">
        {isSent && t('security.linkSent', { email, minutes: RESET_LINK_MINUTES })}
      </p>
      <FormProblem problem={problem} />
      <div ref={containerRef} />
    </div>
  );
}
