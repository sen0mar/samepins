import {
  readerPath,
  type BuyBlockReason,
  type GuidePreview,
  type Language,
} from '@samepins/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { FormProblem } from '~/components/ui/form-problem';
import { describeError } from '~/lib/errors';
import { localizedPath } from '~/lib/i18n';
import { viewerQuery } from '../api/viewer-query';
import { AgeStep } from './age-step';
import { BuyForm } from './buy-form';
import { SignInStep } from './sign-in-step';

export interface BuyStepsProps {
  guide: GuidePreview;
  language: Language;
  leaveFor: (url: string) => void;
}

/** What to say to people who can't buy it, whatever they do here. */
const REFUSALS = {
  own_guide: 'ownGuide',
  not_eu_location: 'notInCountry',
  not_eu_residence: 'notInCountry',
  demo_real_guide: 'demo',
  seller_unavailable: 'unavailable',
  suspended: 'unavailable',
} as const satisfies Partial<Record<BuyBlockReason, string>>;

/** The next thing this person needs to do to buy the guide, or why they can't. */
export function BuySteps({ guide, language, leaveFor }: BuyStepsProps) {
  const { t } = useTranslation('checkout');
  const { data: viewer, error } = useQuery(viewerQuery(guide.code, language));

  if (error) return <FormProblem problem={describeError(error)} />;
  if (!viewer) return <p role="status">{t('loading')}</p>;

  switch (viewer.blockReason) {
    case 'sign_in':
      return <SignInStep guide={guide} language={language} />;
    case 'age_needed':
      return <AgeStep />;
    case 'owned':
      return (
        <div className="flex flex-col gap-4">
          <p className="text-lg font-semibold">{t('owned')}</p>
          <Button asChild size="xl">
            <a href={localizedPath(language, readerPath(guide))}>{t('open')}</a>
          </Button>
        </div>
      );
    case 'residence_missing':
    case null:
      return (
        // Another text to agree to starts again, with an empty box.
        <BuyForm
          key={viewer.waiverTextId}
          guide={guide}
          viewer={viewer}
          language={language}
          leaveFor={leaveFor}
        />
      );
    default:
      return <p>{t(REFUSALS[viewer.blockReason])}</p>;
  }
}
