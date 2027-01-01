import type { Language } from '@samepins/shared';
import type { Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Map, type ErrorEvent } from 'react-map-gl/maplibre';
import { useIsDark } from '~/lib/theme';
import './map-canvas.css';
import { readMapColours } from './style/map-colours';
import { MapMarks, type MapArea, type MapPin } from './map-marks';
import { fitOf, MapMoves } from './map-moves';
import { mapStyle } from './style/map-style';

/** What the map shows at first: a place, or everything between two corners. */
export type MapView =
  | { latitude: number; longitude: number; zoom: number }
  | {
      bounds: [west: number, south: number, east: number, north: number];
      /** How close it may start when the corners are near each other. */
      closest?: number;
    };

export interface MapCanvasProps {
  /** What the map shows, for screen readers. */
  label: string;
  /** The map goes there again whenever this is another object. */
  view: MapView;
  pins?: MapPin[] | undefined;
  areas?: MapArea[] | undefined;
  /** The pins of the other days step back. */
  activeDay?: number | undefined;
  /** The number of the pin that stands out. */
  selected?: number | undefined;
  /** Makes the pins something to press. */
  onSelect?: ((number: number) => void) | undefined;
  isFullScreen?: boolean | undefined;
  /** How close a visitor may come. */
  maxZoom?: number | undefined;
  /** The emergency switch, `MAP_STYLE_URL`: another service's map instead of ours. */
  styleUrl?: string | undefined;
  /** This browser can't draw a map at all. */
  onFail: () => void;
}

function useMapStyle(styleUrl: string | undefined) {
  const { i18n } = useTranslation();
  const isDark = useIsDark();
  const language = i18n.language as Language;

  return useMemo(
    () =>
      styleUrl ??
      mapStyle({ colours: readMapColours(), isDark, language, site: window.location.origin }),
    [styleUrl, isDark, language],
  );
}

/** MapLibre's own texts, the ones a visitor can meet. */
function useMapTexts(label: string) {
  const { t } = useTranslation('map');

  return {
    'Map.Title': label,
    'CooperativeGesturesHandler.WindowsHelpText': t('gestures.windows'),
    'CooperativeGesturesHandler.MacHelpText': t('gestures.mac'),
    'CooperativeGesturesHandler.MobileHelpText': t('gestures.touch'),
  };
}

/** North stays up: there is no compass to turn the map back with. */
function keepNorthUp(map: MapLibreMap) {
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
}

/** The map itself. Only `loadMapCanvas` may import this file: it brings MapLibre along. */
export function MapCanvas(props: MapCanvasProps) {
  const { label, view, pins, areas, activeDay, selected, onSelect, isFullScreen = false } = props;
  const { maxZoom = 18, styleUrl, onFail } = props;
  const texts = useMapTexts(label);
  const style = useMapStyle(styleUrl);

  // Without a map, it never started. Later errors are single squares, which it asks for again.
  const handleError = ({ target, error }: ErrorEvent) => {
    console.error(error);
    if (!(target as MapLibreMap | null)) onFail();
  };

  return (
    <Map
      workerUrl={workerUrl}
      mapStyle={style}
      initialViewState={'bounds' in view ? { ...view, fitBoundsOptions: fitOf(view) } : view}
      maxZoom={maxZoom}
      locale={texts}
      attributionControl={{ compact: false }}
      cooperativeGestures
      dragRotate={false}
      touchPitch={false}
      onLoad={({ target }) => {
        keepNorthUp(target);
      }}
      onError={handleError}
    >
      <MapMarks
        pins={pins}
        areas={areas}
        activeDay={activeDay}
        selected={selected}
        onSelect={onSelect}
      />
      <MapMoves
        view={view}
        selected={pins?.find(({ number }) => number === selected)}
        isFullScreen={isFullScreen}
      />
    </Map>
  );
}
