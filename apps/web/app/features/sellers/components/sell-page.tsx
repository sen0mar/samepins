import type { Language, SellerStatus } from '@samepins/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FormProblem } from '~/components/ui/form-problem';
import { describeError } from '~/lib/errors';
import { meQuery } from '~/lib/session';
import { sellerQuery } from '../api/seller-query';
import { PublicDetailsNote } from './public-details-note';
import { SellIntro } from './sell-intro';
import { SellerProgress, type SellerProgressProps } from './seller-progress';
import { StartSellingForm } from './start-selling-form';
import { TestModeNotice } from './test-mode-notice';

export interface SellPageProps {
  language: Language;
  /** Opens a page of another site. */
  leaveFor?: (url: string) => void;
}

const openPage = (url: string) => {
  window.location.assign(url);
};

/** Selling, from the introduction to an account at Stripe that can take payments. */
export function SellPage({ language, leaveFor = openPage }: SellPageProps) {
  const { t } = useTranslation('sell');
  const { data: seller, error, isPending } = useQuery(sellerQuery);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl">{t('title')}</h1>
      {isPending && <p role="status">{t('status.checking')}</p>}
      {!seller && error && <FormProblem problem={describeError(error)} />}
      {seller && <Selling seller={seller} language={language} leaveFor={leaveFor} />}
    </div>
  );
}

type SellingProps = Required<SellPageProps> & { seller: SellerStatus };

function Selling({ seller: { isTest, account }, ...page }: SellingProps) {
  return (
    <>
      {isTest && <TestModeNotice />}
      {account ? <AtStripe account={account} {...page} /> : <NotSelling {...page} />}
    </>
  );
}

function AtStripe(progress: SellerProgressProps) {
  return (
    <>
      <SellerProgress {...progress} />
      <PublicDetailsNote />
    </>
  );
}

function NotSelling(page: Required<SellPageProps>) {
  const { t } = useTranslation('sell');
  const { data: me } = useQuery(meQuery);

  return (
    <>
      <SellIntro />
      {me?.isAdult === false && <p className="font-semibold">{t('tooYoung')}</p>}
      {me && me.isAdult !== false && (
        <>
          <PublicDetailsNote />
          <StartSellingForm me={me} {...page} />
        </>
      )}
    </>
  );
}
