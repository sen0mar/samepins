import { guidePath, type GuidePreview, type Language } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '~/components/ui/button';
import { localizedPath } from '~/lib/i18n';
import { signInPath } from '~/lib/redirect';

/** Signing in comes back here, with the sheet open. */
export function SignInStep({ guide, language }: { guide: GuidePreview; language: Language }) {
  const { t } = useTranslation('checkout');
  const redirect = `${localizedPath(language, guidePath(guide))}?buy=1`;

  return (
    <>
      <p>{t('signIn.body')}</p>
      <Button size="lg" asChild>
        <Link to={signInPath(language, { redirect })}>{t('signIn.button')}</Link>
      </Button>
    </>
  );
}
