import { describe, expect, it } from 'vitest';
import { createPhotoLinks } from './photo-links';

const DAY_MS = 24 * 60 * 60 * 1000;

const signLink = (url: string, expiresAt: Date) => `${url}?until=${expiresAt.toISOString()}`;

const linksOn = (now: Date) =>
  createPhotoLinks({ siteUrl: 'https://samepins.com', signLink, now: () => now });

const expiryOf = (link: string) => new Date(new URL(link).searchParams.get('until') ?? '');

describe('links to a photo everyone may see', () => {
  const days = Array.from(
    { length: 28 },
    (_, day) => new Date(Date.UTC(2026, 11, 31, 13) + day * DAY_MS),
  );

  it('outlive every copy of the page they are on', () => {
    for (const day of days) {
      const daysLeft =
        (expiryOf(linksOn(day).open('a').screenUrl).getTime() - day.getTime()) / DAY_MS;

      expect(daysLeft).toBeGreaterThanOrEqual(7);
      expect(daysLeft).toBeLessThanOrEqual(14);
    }
  });

  it('stay the same for a week, so browsers keep the photo', () => {
    const links = new Set(days.map((day) => linksOn(day).open('a').thumbUrl));

    expect(links.size).toBeLessThanOrEqual(5);
  });

  it('include the image for other sites', () => {
    expect(linksOn(new Date()).shareImage('a')).toMatch(
      /^https:\/\/samepins\.com\/photos\/a\/og\.jpg\?until=/,
    );
  });
});

it('needs no signature for the blurred copy', () => {
  expect(linksOn(new Date()).blurred('a')).toBe('https://samepins.com/photos/a/blur.webp');
});

it('signs nothing on a laptop', () => {
  const links = createPhotoLinks({ siteUrl: 'http://localhost:5173' });

  expect(links.open('a').thumbUrl).toBe('http://localhost:5173/photos/a/thumb.webp');
});
