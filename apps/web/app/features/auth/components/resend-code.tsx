import { VERIFICATION_CODE } from '@samepins/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { FormProblem } from '~/components/ui/form-problem';
import { useSubmit } from '~/lib/submit';
import { useCountdown } from '../hooks/use-countdown';

/** "Send a new code", at most once a minute. */
export function ResendCode({ onResend }: { onResend: () => Promise<void> }) {
  const { t } = useTranslation('auth');
  const [isResent, setIsResent] = useState(false);
  const { left, restart } = useCountdown(VERIFICATION_CODE.resendSeconds);
  const { submit, submitting, problem } = useSubmit(async () => {
    await onResend();
    setIsResent(true);
    restart();
  });

  return (
    <>
      <p role="status" className="text-sm empty:hidden">
        {isResent && t('code.resent')}
      </p>
      <FormProblem problem={problem} />
      <Button
        type="button"
        variant="outline"
        disabled={left > 0 || submitting}
        onClick={() => void submit()}
      >
        {left > 0 ? t('code.resendIn', { seconds: left }) : t('code.resend')}
      </Button>
    </>
  );
}
