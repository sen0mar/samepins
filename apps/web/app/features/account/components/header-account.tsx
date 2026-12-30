import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { localizedPath } from '~/lib/i18n';
import { useHasSignedIn } from '~/lib/session';

// Only for people who are signed in, so visitors never download it.
const SignedIn = lazy(() => import('./signed-in'));

/** The right side of the header. The server always renders "Sign in": its pages are the same for everybody. */
export function HeaderAccount() {
  const { t, i18n } = useTranslation();
  const hasSignedIn = useHasSignedIn();

  if (hasSignedIn) {
    return (
      <Suspense fallback={null}>
        <SignedIn />
      </Suspense>
    );
  }

  return (
    <Button asChild variant="outline">
      <a href={localizedPath(i18n.language, '/sign-in')}>{t('account.signIn')}</a>
    </Button>
  );
}
