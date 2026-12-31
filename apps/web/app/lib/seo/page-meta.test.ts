import { expect, it } from 'vitest';
import { pageMeta } from './page-meta';

const page = {
  title: 'Japan · €8',
  description: 'Nine days.',
  path: '/g/abc/japan',
  language: 'fr',
  siteUrl: 'https://samepins.com',
} as const;

it('names this language as the page itself, and the others as its translations', () => {
  const meta = pageMeta(page);

  expect(meta).toContainEqual({
    tagName: 'link',
    rel: 'canonical',
    href: 'https://samepins.com/fr/g/abc/japan',
  });
  expect(meta.filter((tag) => 'hrefLang' in tag)).toHaveLength(5);
  expect(meta).toContainEqual({
    tagName: 'link',
    rel: 'alternate',
    hrefLang: 'x-default',
    href: 'https://samepins.com/g/abc/japan',
  });
});

it('has a large picture for other sites only when there is one', () => {
  const card = { name: 'twitter:card', content: 'summary_large_image' };

  expect(pageMeta({ ...page, imageUrl: 'https://samepins.com/og.jpg' })).toContainEqual(card);
  expect(pageMeta(page)).not.toContainEqual(card);
});
