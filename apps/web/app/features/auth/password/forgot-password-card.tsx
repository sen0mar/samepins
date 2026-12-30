import { zodResolver } from '@hookform/resolvers/zod';
import { requestPasswordReset, type Language } from '@samepins/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { browserApi } from '~/lib/api';
import { useBotCheck } from '~/lib/turnstile';
import { forgotPasswordSchema } from '../api/form-schemas';
import { FormProblem } from '../components/form-problem';
import { useSubmit } from '../hooks/use-submit';
import { CARD } from '../components/card';
import { LinkSent } from './link-sent';

export interface ForgotPasswordCardProps {
  language: Language;
  /** Turnstile's public key (docs/backend/auth.md "Turnstile"). */
  siteKey: string;
  signInPath: string;
}

/** Asks for a reset link. The answer is the same whether or not the email has an account. */
export function ForgotPasswordCard({ language, siteKey, signInPath }: ForgotPasswordCardProps) {
  const { t } = useTranslation('auth');
  const { containerRef, getToken } = useBotCheck(siteKey, language);
  const [sentTo, setSentTo] = useState<string>();
  const { submit, submitting, problem } = useSubmit(async ({ email }: { email: string }) => {
    const captchaToken = await getToken();
    await browserApi(requestPasswordReset, { body: { email, captchaToken } });
    setSentTo(email);
  });
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });
  const { errors } = formState;

  return (
    <div className={CARD}>
      {sentTo ? (
        <LinkSent email={sentTo} />
      ) : (
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => void handleSubmit(submit)(event)}
        >
          <p>{t('forgot.body')}</p>
          <Field
            id="forgot-email"
            label={t('email.label')}
            error={errors.email && t('email.invalid')}
          >
            {(control) => (
              <Input type="email" autoComplete="username" {...register('email')} {...control} />
            )}
          </Field>

          <FormProblem problem={problem} />
          <Button type="submit" size="lg" disabled={submitting}>
            {submitting ? t('forgot.submitting') : t('forgot.submit')}
          </Button>
        </form>
      )}

      <Button asChild variant="ghost">
        <a href={signInPath}>{t('forgot.back')}</a>
      </Button>
      <div ref={containerRef} />
    </div>
  );
}
