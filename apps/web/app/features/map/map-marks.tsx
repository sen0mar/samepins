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
  /** The pins of the other days step back. */
  activeDay?: number | undefined;
  /** The number of the pin that stands out. */
  selected?: number | undefined;
  onSelect?: ((number: number) => void) | undefined;
}

/**
 * Pins and areas on the map (design/README.md "Map style"). Hidden from screen readers: the page
 * says the same in words, and its list does what pressing a pin does.
 */
export function MapMarks(props: MapMarksProps) {
  const { pins = [], areas = [], activeDay, selected, onSelect } = props;

  return (
    <>
      {areas.length > 0 && <Areas areas={areas} />}
      {pins.map((pin) => (
        <Pin
          key={pin.number}
          pin={pin}
          isAside={activeDay !== undefined && pin.day !== activeDay}
          isSelected={pin.number === selected}
          onSelect={onSelect}
        />
      ))}
    </>
  );
}

interface PinProps extends Pick<MapMarksProps, 'onSelect'> {
  pin: MapPin;
  isAside: boolean;
  isSelected: boolean;
}

function Pin({ pin, isAside, isSelected, onSelect }: PinProps) {
  const { number, day, latitude, longitude } = pin;

  return (
    <Marker
      latitude={latitude}
      longitude={longitude}
      // Pins that are close together: the one that matters most is on top.
      style={{ zIndex: isSelected ? 2 : Number(!isAside) }}
      onClick={() => {
        onSelect?.(number);
      }}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid place-items-center rounded-full border-[2.5px] border-white text-xs font-extrabold text-white shadow-md',
          isSelected ? 'size-10 text-base ring-3 ring-ring' : 'size-7',
          isAside && 'opacity-60',
          onSelect && 'cursor-pointer',
          dayColour(day),
        )}
      >
        {number}
      </span>
    </Marker>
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
