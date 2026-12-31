import { DEFAULT_LANGUAGE, LANGUAGES, localizedPath, type Language } from '@samepins/shared';
import type { MetaDescriptor } from 'react-router';

interface PageAbout {
  title: string;
  description: string;
  /** The English address, e.g. `/g/abc/japan`: each language adds its own prefix. */
  path: string;
  language: Language;
  /** e.g. `https://samepins.com`. */
  siteUrl: string;
  /** What other sites show next to a link. */
  imageUrl?: string | null;
}

/** What search engines and link previews read (docs/frontend/platform.md "SEO"). */
export function pageMeta(page: PageAbout): MetaDescriptor[] {
  const { title, description, path, language, siteUrl, imageUrl } = page;
  const urlIn = (other: Language) => new URL(localizedPath(other, path), siteUrl).href;

  const alternate = (hrefLang: string, other: Language) => ({
    tagName: 'link',
    rel: 'alternate',
    hrefLang,
    href: urlIn(other),
  });

  return [
    { title: `${title} · Samepins` },
    { name: 'description', content: description },
    { tagName: 'link', rel: 'canonical', href: urlIn(language) },
    ...LANGUAGES.map((other) => alternate(other, other)),
    alternate('x-default', DEFAULT_LANGUAGE),
    { property: 'og:site_name', content: 'Samepins' },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: urlIn(language) },
    ...(imageUrl
      ? [
          { property: 'og:image', content: imageUrl },
          { name: 'twitter:card', content: 'summary_large_image' },
        ]
      : []),
  ];
}
