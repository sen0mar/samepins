import { createOnboardingLink, type Language, type SellerStatus } from '@samepins/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { CARD } from '~/components/ui/card';
import { FormProblem } from '~/components/ui/form-problem';
import { browserApi } from '~/lib/api';
import { useSubmit } from '~/lib/submit';
import { sellerQuery } from '../api/seller-query';

type SellerAccount = NonNullable<SellerStatus['account']>;

export interface SellerProgressProps {
  account: SellerAccount;
  language: Language;
  leaveFor: (url: string) => void;
}

/** Which texts a status shows. Without an account at Stripe there is as much to do as before. */
const VIEWS = {
  complete: 'done',
  pending: 'pending',
  action_needed: 'action',
  not_started: 'action',
} as const satisfies Record<SellerAccount['onboardingStatus'], string>;

/** How far the seller is at Stripe, and the one thing to do next. */
export function SellerProgress({ account, language, leaveFor }: SellerProgressProps) {
  const { t } = useTranslation('sell');
  const view = VIEWS[account.onboardingStatus];

  return (
    <section className={CARD}>
      <h2 className="text-xl">{t(`status.${view}Title`)}</h2>
      <p>{t(`status.${view}`)}</p>
      <dl className="flex flex-col gap-2">
        <Ability name={t('status.charges')} isOn={account.chargesEnabled} />
        <Ability name={t('status.payouts')} isOn={account.payoutsEnabled} />
      </dl>

      {view === 'done' && <Dashboard />}
      {view === 'pending' && <CheckAgain />}
      {view === 'action' && <ContinueSetup language={language} leaveFor={leaveFor} />}
    </section>
  );
}

function Ability({ name, isOn }: { name: string; isOn: boolean }) {
  const { t } = useTranslation('sell');

  return (
    <div className="flex justify-between gap-4">
      <dt>{name}</dt>
      <dd className="font-semibold">{isOn ? t('status.on') : t('status.off')}</dd>
    </div>
  );
}

function Dashboard() {
  const { t } = useTranslation('sell');

  return (
    <>
      <p className="text-sm text-muted-foreground">{t('status.receipts')}</p>
      <Button asChild variant="outline" size="lg">
        <a href="https://dashboard.stripe.com" target="_blank" rel="noreferrer">
          {t('status.dashboard')}
        </a>
      </Button>
    </>
  );
}

function CheckAgain() {
  const { t } = useTranslation('sell');
  const queryClient = useQueryClient();
  const { submit, submitting, problem } = useSubmit(() =>
    queryClient.refetchQueries({ queryKey: sellerQuery.queryKey }, { throwOnError: true }),
  );

  return (
    <>
      <FormProblem problem={problem} />
      <Button variant="outline" size="lg" disabled={submitting} onClick={() => void submit()}>
        {submitting ? t('status.checking') : t('status.checkAgain')}
      </Button>
    </>
  );
}

function ContinueSetup({ language, leaveFor }: Pick<SellerProgressProps, 'language' | 'leaveFor'>) {
  const { t } = useTranslation('sell');
  const { submit, submitting, problem } = useSubmit(async () => {
    const { onboardingUrl } = await browserApi(createOnboardingLink, {
      body: { locale: language },
    });
    leaveFor(onboardingUrl);
  });

  return (
    <>
      <FormProblem problem={problem} />
      <Button size="lg" disabled={submitting} onClick={() => void submit()}>
        {submitting ? t('form.submitting') : t('status.continue')}
      </Button>
    </>
  );
}
