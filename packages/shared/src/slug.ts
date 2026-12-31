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
