import { useEffect, useRef } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import type { MapView } from './map-canvas';
import type { MapPin } from './map-marks';

/** Room around the corners for whole pins, and by default no closer than a town. */
const PADDING = 48;
const TOWN = 12;

export const fitOf = ({ closest = TOWN }: { closest?: number | undefined }) => ({
  padding: PADDING,
  maxZoom: closest,
});

export interface MapMovesProps {
  view: MapView;
  /** The pin that stands out. */
  selected?: MapPin | undefined;
  /** Nothing to scroll past around the map: one finger moves it. */
  isFullScreen: boolean;
}

/** Follows the page: to another view when that changes, and to the chosen pin if it is out of sight. */
export function MapMoves({ view, selected, isFullScreen }: MapMovesProps) {
  const { current: map } = useMap();
  const shown = useRef(view);

  useEffect(() => {
    if (!map) return;

    if (shown.current !== view) {
      shown.current = view;
      if ('bounds' in view) map.fitBounds(view.bounds, fitOf(view));
      else map.easeTo({ center: [view.longitude, view.latitude], zoom: view.zoom });

      return;
    }

    const place = selected && { lng: selected.longitude, lat: selected.latitude };
    if (place && !map.getBounds().contains(place)) map.easeTo({ center: place });
  }, [map, view, selected]);

  useEffect(() => {
    const gestures = map?.getMap().cooperativeGestures;
    if (isFullScreen) gestures?.disable();
    else gestures?.enable();
  }, [map, isFullScreen]);

  return null;
}
