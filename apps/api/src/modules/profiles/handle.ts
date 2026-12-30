import { randomInt } from 'node:crypto';

const FALLBACK = 'traveller';
const NAME_LENGTH = 24;

/** `Ana Pérez` → `ana_perez_4821`. The digits make it free, most of the time. */
export function suggestHandle(displayName: string): string {
  const name = displayName
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .slice(0, NAME_LENGTH)
    .replace(/^_+|_+$/g, '');

  return `${name || FALLBACK}_${String(randomInt(1000, 10_000))}`;
}
