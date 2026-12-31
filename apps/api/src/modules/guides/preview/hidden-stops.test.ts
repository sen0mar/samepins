import { expect, it } from 'vitest';
import { createPhotoLinks } from '../../photos';
import { groupHiddenStops } from './hidden-stops';

const links = createPhotoLinks({ siteUrl: 'https://samepins.com' });

const stop = (id: string, city: string, latitude: number, longitude: number) => ({
  id,
  day: 1,
  city,
  location: { latitude, longitude },
});

const photo = (stopId: string, id: string) => ({
  stopId,
  id,
  width: 1600,
  height: 1200,
  blurData: null,
});

it('counts the stops of a day per city', () => {
  const stops = [
    stop('a', 'Kyoto', 35, 135),
    stop('b', 'Nara', 34, 135),
    stop('c', 'Kyoto', 35, 135),
  ];

  const groups = groupHiddenStops(stops, () => [], links);

  expect(groups.map(({ city, count }) => [city, count])).toEqual([
    ['Kyoto', 2],
    ['Nara', 1],
  ]);
});

it('gives a rough area, even for a city with one stop', () => {
  const [group] = groupHiddenStops([stop('a', 'Lisbon', 38.71393, -9.13347)], () => [], links);

  expect(group?.area).toEqual({ latitude: 38.7, longitude: -9.15 });
});

it('shows at most three blurred photos of a city', () => {
  const photosOf = (id: string) => [photo(id, `${id}1`), photo(id, `${id}2`)];
  const stops = [stop('a', 'Lisbon', 38, -9), stop('b', 'Lisbon', 38, -9)];

  const [group] = groupHiddenStops(stops, photosOf, links);

  expect(group?.blurredPhotos.map(({ blurUrl }) => blurUrl)).toEqual([
    'https://samepins.com/photos/a1/blur.webp',
    'https://samepins.com/photos/a2/blur.webp',
    'https://samepins.com/photos/b1/blur.webp',
  ]);
});
