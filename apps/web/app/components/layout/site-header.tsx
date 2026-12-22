import { useTranslation } from 'react-i18next';

/** Skip link + site name; discovery, language and the user menu arrive with their features. */
export function SiteHeader() {
  const { t } = useTranslation();

  return (
    <header className="border-b">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-full focus:bg-background focus:px-4 focus:py-2"
      >
        {t('skipToContent')}
      </a>
      <div className="mx-auto flex min-h-16 w-full max-w-page items-center px-4 sm:px-5">
        <span className="text-xl font-extrabold">{t('siteName')}</span>
      </div>
    </header>
  );
}
