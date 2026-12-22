import { useTranslation } from 'react-i18next';

/** What a layout's error boundary shows: not found, or something went wrong. */
export function ErrorPage({ notFound }: { notFound: boolean }) {
  const { t } = useTranslation();

  return (
    <main id="main" className="mx-auto w-full max-w-page px-4 py-16 sm:px-5">
      <h1 className="text-3xl">{notFound ? t('notFound.title') : t('error.title')}</h1>
      <p className="mt-4 max-w-prose text-muted-foreground">
        {notFound ? t('notFound.body') : t('error.body')}
      </p>
    </main>
  );
}
