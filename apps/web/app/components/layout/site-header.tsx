import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { localizedPath } from '~/lib/i18n';

/**
 * Skip link, site name, and what the layout puts on the right (the visitor's account). Plain links,
 * here and in the footer: React Router's would add 4 kB to every public page (docs/frontend/quality.md
 * "Performance budgets").
 */
export function SiteHeader({ children }: { children?: ReactNode }) {
  const { t, i18n } = useTranslation();

  return (
    <header className="border-b">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-full focus:bg-background focus:px-4 focus:py-2"
      >
        {t('skipToContent')}
      </a>
      <div className="mx-auto flex min-h-16 w-full max-w-page items-center justify-between gap-4 px-4 sm:px-5">
        <a href={localizedPath(i18n.language, '/')} className="text-xl font-extrabold">
          {t('siteName')}
        </a>
        {children}
      </div>
    </header>
  );
}
