import type { HiddenStops } from '@samepins/shared';
import type { PhotoLinks } from '../../photos';
import type { StopPhotoRow } from '../content';
import type { HiddenStopRow } from './preview.repository';

/** About 5 km between two lines of this grid. */
const GRID_DEGREES = 0.05;

/** More would only make the page heavier. */
const MOST_PHOTOS = 3;

/** A day's hidden stops, city by city: how many, roughly where, and a few blurred photos. */
export function groupHiddenStops(
  stops: HiddenStopRow[],
  photosOf: (stopId: string) => StopPhotoRow[],
  links: PhotoLinks,
): HiddenStops[] {
  const byCity = Map.groupBy(stops, (stop) => stop.city);

  return [...byCity].map(([city, inCity]) => ({
    city,
    count: inCity.length,
    area: roughAreaOf(inCity),
    blurredPhotos: inCity
      .flatMap((stop) => photosOf(stop.id))
      .slice(0, MOST_PHOTOS)
      .map(({ id, blurData }) => ({ blurData, blurUrl: links.blurred(id) })),
  }));
}

/** The middle of the stops, moved to the nearest crossing of the grid: never one of their pins. */
function roughAreaOf(stops: HiddenStopRow[]): HiddenStops['area'] {
  const middle = (axis: 'latitude' | 'longitude') =>
    toGrid(stops.reduce((sum, { location }) => sum + location[axis], 0) / stops.length);

  return { latitude: middle('latitude'), longitude: middle('longitude') };
}

const toGrid = (degrees: number) =>
  Number((Math.round(degrees / GRID_DEGREES) * GRID_DEGREES).toFixed(2));
