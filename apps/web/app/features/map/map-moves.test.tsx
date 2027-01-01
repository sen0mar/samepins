import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapView } from './map-canvas';
import { MapMoves, type MapMovesProps } from './map-moves';

const gestures = { enable: vi.fn(), disable: vi.fn() };
const inSight = vi.fn(() => true);
const map = {
  fitBounds: vi.fn(),
  easeTo: vi.fn(),
  getBounds: () => ({ contains: inSight }),
  getMap: () => ({ cooperativeGestures: gestures }),
};

vi.mock('react-map-gl/maplibre', () => ({ useMap: () => ({ current: map }) }));

const TRIP: MapView = { bounds: [-9.5, 38.69, -9.13, 38.8] };
const DAY: MapView = { bounds: [-9.21, 38.69, -9.2, 38.7], closest: 15 };
const PIN = { number: 5, day: 2, latitude: 38.69789, longitude: -9.20671 };

const show = (first: MapMovesProps) => {
  const { rerender } = render(<MapMoves {...first} />);

  return (next: MapMovesProps) => {
    rerender(<MapMoves {...next} />);
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  inSight.mockReturnValue(true);
});

describe('a map that follows its page', () => {
  it('stays where it starts, then goes to each new view', () => {
    const change = show({ view: TRIP, isFullScreen: false });
    expect(map.fitBounds).not.toHaveBeenCalled();

    change({ view: DAY, isFullScreen: false });

    expect(map.fitBounds).toHaveBeenCalledExactlyOnceWith(DAY.bounds, { padding: 48, maxZoom: 15 });
  });

  it('only moves to the chosen pin when it is out of sight', () => {
    const change = show({ view: TRIP, isFullScreen: false });

    change({ view: TRIP, selected: PIN, isFullScreen: false });
    expect(map.easeTo).not.toHaveBeenCalled();

    inSight.mockReturnValue(false);
    change({ view: TRIP, selected: { ...PIN }, isFullScreen: false });
    expect(map.easeTo).toHaveBeenCalledWith({
      center: { lng: PIN.longitude, lat: PIN.latitude },
    });
  });

  it('moves with one finger on the full screen only', () => {
    const change = show({ view: TRIP, isFullScreen: false });
    expect(gestures.disable).not.toHaveBeenCalled();

    change({ view: TRIP, isFullScreen: true });
    expect(gestures.disable).toHaveBeenCalledOnce();
  });
});
