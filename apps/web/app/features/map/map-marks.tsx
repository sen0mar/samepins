import { useEffect, useState } from 'react';
import { Marker, useMap } from 'react-map-gl/maplibre';
import { dayColour } from '~/components/ui/day-colour';
import { cn } from '~/lib/utils';

interface Place {
  latitude: number;
  longitude: number;
}

/** An exact place. */
export interface MapPin extends Place {
  number: number;
  /** Gives the pin its colour. */
  day: number;
}

/** Somewhere around here. */
export interface MapArea extends Place {
  radiusKm: number;
}

export interface MapMarksProps {
  pins?: MapPin[] | undefined;
  areas?: MapArea[] | undefined;
}

/**
 * Pins and areas on the map (design/README.md "Map style"). Hidden from screen readers: the page
 * says the same in words.
 */
export function MapMarks({ pins = [], areas = [] }: MapMarksProps) {
  return (
    <>
      {areas.length > 0 && <Areas areas={areas} />}
      {pins.map((pin) => (
        <Marker key={pin.number} latitude={pin.latitude} longitude={pin.longitude}>
          <span
            aria-hidden="true"
            className={cn(
              'grid size-7 place-items-center rounded-full border-[2.5px] border-white text-xs font-extrabold text-white shadow-md',
              dayColour(pin.day),
            )}
          >
            {pin.number}
          </span>
        </Marker>
      ))}
    </>
  );
}

function Areas({ areas }: { areas: MapArea[] }) {
  const zoom = useZoom();

  return areas.map((area) => (
    <Marker
      key={`${String(area.latitude)},${String(area.longitude)}`}
      latitude={area.latitude}
      longitude={area.longitude}
      className="pointer-events-none"
    >
      <span
        aria-hidden="true"
        className="block rounded-full border-2 border-dashed border-map-area bg-map-area/16"
        style={{ width: diameterOf(area, zoom), aspectRatio: 1 }}
      />
    </Marker>
  ));
}

function useZoom(): number {
  const { current: map } = useMap();
  const [zoom, setZoom] = useState(() => map?.getZoom() ?? 0);

  useEffect(() => {
    if (!map) return;

    const update = () => {
      setZoom(map.getZoom());
    };
    update();
    map.on('zoom', update);

    return () => {
      map.off('zoom', update);
    };
  }, [map]);

  return zoom;
}

/** Kilometres per pixel on the equator when the whole world is one square of 512 pixels. */
const KM_PER_PIXEL = 40_075 / 512;

/** Below this a circle would look like a pin. */
const SMALLEST = 44;

/** As wide as the area is on the ground, so coming closer never makes the place look more exact. */
export function diameterOf({ latitude, radiusKm }: MapArea, zoom: number): number {
  const kmPerPixel = (KM_PER_PIXEL * Math.cos((latitude * Math.PI) / 180)) / 2 ** zoom;

  return Math.max(SMALLEST, Math.round((2 * radiusKm) / kmPerPixel));
}
