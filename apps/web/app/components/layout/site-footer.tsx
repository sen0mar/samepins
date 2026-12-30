import { useTranslation } from 'react-i18next';
import { localizedPath } from '~/lib/i18n';

const LINK = 'inline-flex min-h-11 items-center underline';

/** The legal pages; "Report", "How it's built" and the demo join with their steps. */
export function SiteFooter() {
  const { t, i18n } = useTranslation();

  return (
    <footer className="border-t">
      <nav
        aria-label={t('footer.label')}
        className="mx-auto flex w-full max-w-page flex-wrap gap-x-6 px-4 py-4 text-sm sm:px-5"
      >
        <a href={localizedPath(i18n.language, '/legal/terms')} className={LINK}>
          {t('footer.terms')}
        </a>
        <a href={localizedPath(i18n.language, '/legal/privacy')} className={LINK}>
          {t('footer.privacy')}
        </a>
      </nav>
    </footer>
  );
}
