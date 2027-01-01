import { BookOpen, CircleUser, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { localizedPath } from '~/lib/i18n';

/** Discover joins with its own step. */
const TABS = [
  { name: 'library', path: '/library', icon: BookOpen },
  { name: 'sell', path: '/sell', icon: Store },
  { name: 'account', path: '/account', icon: CircleUser },
] as const;

/** The pages of someone who is signed in: tabs at the bottom of a phone, at the side of a computer. */
export function AppNav() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();

  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[env(safe-area-inset-bottom)] text-card-foreground lg:sticky lg:top-0 lg:h-dvh lg:w-28 lg:shrink-0 lg:border-t-0 lg:border-r lg:pt-6"
    >
      <ul className="flex lg:flex-col lg:gap-2 lg:px-2">
        {TABS.map(({ name, path, icon: Icon }) => {
          const href = localizedPath(i18n.language, path);
          const isHere = pathname === href || pathname.startsWith(`${href}/`);

          return (
            <li key={name} className="grow">
              <a
                href={href}
                aria-current={isHere ? 'page' : undefined}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md text-xs font-semibold text-muted-foreground hover:text-foreground aria-[current=page]:text-primary lg:aria-[current=page]:bg-secondary lg:aria-[current=page]:text-secondary-foreground"
              >
                <Icon aria-hidden="true" className="size-5" />
                {t(`nav.${name}`)}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
