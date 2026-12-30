import type { Language } from '@samepins/shared';
import { Tabs } from 'radix-ui';
import { useTranslation } from 'react-i18next';
import { CARD } from '~/components/ui/card';
import { useBotCheck } from '~/lib/turnstile';
import { useSignInFlow } from '../hooks/use-sign-in-flow';
import { CodeForm } from './code-form';
import { CreateAccountForm } from './create-account-form';
import { FinishForm } from './finish-form';
import { SignInForm } from './sign-in-form';

export interface SignInCardProps {
  language: Language;
  /** Turnstile's public key (docs/backend/auth.md "Turnstile"). */
  siteKey: string;
  /** Where a reset link can be asked for. */
  forgotPath: string;
}

const TAB =
  'min-h-11 flex-1 rounded-full px-3 font-semibold data-[state=active]:bg-foreground data-[state=active]:text-background';

/** Sign in or create an account, then the emailed code if the address isn't confirmed yet. */
export function SignInCard({ language, siteKey, forgotPath }: SignInCardProps) {
  const { t } = useTranslation('auth');
  const { containerRef, getToken } = useBotCheck(siteKey, language);
  const flow = useSignInFlow({ language, getToken });
  const { step } = flow;

  return (
    <div className={CARD}>
      {step.name === 'form' && (
        <Tabs.Root defaultValue="sign-in" className="flex flex-col gap-6">
          <Tabs.List aria-label={t('title')} className="flex gap-1 rounded-full bg-muted p-1">
            <Tabs.Trigger value="sign-in" className={TAB}>
              {t('tabs.signIn')}
            </Tabs.Trigger>
            <Tabs.Trigger value="create" className={TAB}>
              {t('tabs.createAccount')}
            </Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="sign-in">
            <SignInForm forgotPath={forgotPath} onSubmit={flow.signIn} />
          </Tabs.Content>
          <Tabs.Content value="create">
            <CreateAccountForm onAccept={flow.giveConsent} onSubmit={flow.createAccount} />
          </Tabs.Content>
        </Tabs.Root>
      )}
      {step.name === 'code' && (
        <CodeForm
          email={step.email}
          onConfirm={flow.confirmCode}
          onResend={flow.resendCode}
          onOtherEmail={flow.startAgain}
        />
      )}
      {step.name === 'finish' && (
        <FinishForm onAccept={flow.giveConsent} onSubmit={flow.finishAccount} />
      )}

      <div ref={containerRef} />
    </div>
  );
}
