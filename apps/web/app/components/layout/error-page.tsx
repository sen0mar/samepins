import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse } from 'react-router';

/** What an error boundary shows: not found, gone for good, or something went wrong. */
export function ErrorPage({ error }: { error: unknown }) {
  return (
    <main id="main" className="mx-auto w-full max-w-page px-4 py-16 sm:px-5">
      <ErrorMessage error={error} />
    </main>
  );
}

/** The same inside a layout, which has its own `<main>`. */
export function ErrorMessage({ error }: { error: unknown }) {
  const { t } = useTranslation();
  const kind = kindOf(error);

  return (
    <>
      <h1 className="text-3xl">{t(`${kind}.title`)}</h1>
      <p className="mt-4 max-w-prose text-muted-foreground">{t(`${kind}.body`)}</p>
    </>
  );
}

function kindOf(error: unknown) {
  if (!isRouteErrorResponse(error)) return 'error';
  if (error.status === 404) return 'notFound';

  return error.status === 410 ? 'gone' : 'error';
}
