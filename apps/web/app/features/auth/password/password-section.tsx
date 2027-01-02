import type { Language } from '@samepins/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CARD } from '~/components/ui/card';
import { FormProblem } from '~/components/ui/form-problem';
import { ApiProblem, browserApi } from '~/lib/api';
import { describeProblem } from '~/lib/errors';
import { ChangePasswordForm } from './change-password-form';
import { EmailLinkButton } from './email-link-button';

export interface PasswordSectionProps {
  email: string;
  language: Language;
  /** Turnstile's public key (docs/backend/auth.md "Turnstile"). */
  siteKey: string;
}

/** "Password and sign-in" of the account page (docs/frontend/ux-flows.md). */
export function PasswordSection(props: PasswordSectionProps) {
  const { t } = useTranslation('auth');
  const { data: methods, error } = useQuery({
    queryKey: ['me', 'sign-in-methods'],
    queryFn: () => browserApi('get', '/api/v1/me/sign-in-methods'),
    retry: false,
  });

  return (
    <section aria-labelledby="password-section" className={CARD}>
      <h2 id="password-section" className="text-xl">
        {t('security.title')}
      </h2>
      <FormProblem problem={error instanceof ApiProblem ? describeProblem(error) : undefined} />

      {methods && (
        <div>
          <p>{t('security.methods')}</p>
          <ul className="list-disc pl-6 font-semibold">
            {methods.password && <li>{t('security.password')}</li>}
            {methods.google && <li>{t('security.google')}</li>}
          </ul>
        </div>
      )}
      {methods?.password && (
        <>
          <h3 className="text-lg">{t('security.change')}</h3>
          <ChangePasswordForm />
          <p>{t('security.forgotCurrent')}</p>
          <EmailLinkButton {...props} label={t('security.emailLink')} />
        </>
      )}
      {methods && !methods.password && (
        <>
          <p>{t('security.none')}</p>
          <EmailLinkButton {...props} label={t('security.set')} />
        </>
      )}
    </section>
  );
}
