const LONGEST = 60;

/** The readable end of an address: `9 days in Japan: Tōkyō` → `9-days-in-japan-tokyo`. */
export function slugOf(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  if (slug.length <= LONGEST) return slug;

  // Whole words only.
  return slug.slice(0, LONGEST + 1).replace(/-[^-]*$/, '');
}

/** Where a guide's page is. Without its readable end, the site sends people on to the one with it. */
export const guidePath = ({ code, slug }: { code: string; slug: string }) =>
  slug ? `/g/${code}/${slug}` : `/g/${code}`;

/** Where its buyers read it. */
export const readerPath = ({ code, slug }: { code: string; slug: string }) =>
  `/library${guidePath({ code, slug })}`;
