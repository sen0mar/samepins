import { act, render, waitFor } from '@testing-library/react';
import type { StyleSpecification } from 'maplibre-gl';
import type { MapProps } from 'react-map-gl/maplibre';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withI18n } from '~/test/i18n';
import { loadMapCanvas } from './load-map-canvas';
import type { MapCanvasProps } from './map-canvas';

// Drawing needs a graphics card, so these tests look at what MapLibre is asked to draw.
const asked = vi.hoisted(() => vi.fn<(props: MapProps) => null>(() => null));

vi.mock('react-map-gl/maplibre', () => ({ Map: asked, Marker: () => null, useMap: () => ({}) }));

const lastAsked = () => asked.mock.lastCall?.[0] ?? {};
const icons = () => (lastAsked().mapStyle as StyleSpecification).sprite;

async function renderCanvas(props: Partial<MapCanvasProps> = {}) {
  const onFail = vi.fn();
  const MapCanvas = await loadMapCanvas();
  const view = { latitude: 38.71, longitude: -9.14, zoom: 12 };

  render(
    await withI18n(<MapCanvas label="Map of Lisbon" view={view} onFail={onFail} {...props} />),
  );

  return { onFail };
}

describe('MapCanvas', () => {
  beforeEach(() => {
    asked.mockClear();
    vi.spyOn(console, 'error').mockReturnValue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.classList.remove('dark');
  });

  it("speaks the page's language, and never hides the credit", async () => {
    await renderCanvas();

    expect(lastAsked()).toMatchObject({
      locale: {
        'Map.Title': 'Map of Lisbon',
        'CooperativeGesturesHandler.MobileHelpText': 'Use two fingers to move the map',
      },
      attributionControl: { compact: false },
      cooperativeGestures: true,
    });
  });

  it('changes its style with the theme of the page', async () => {
    await renderCanvas();
    expect(icons()).toMatch(/\/light$/);

    act(() => {
      document.documentElement.classList.add('dark');
    });

    await waitFor(() => {
      expect(icons()).toMatch(/\/dark$/);
    });
  });

  it("shows another service's map when the emergency switch is on", async () => {
    await renderCanvas({ styleUrl: 'https://tiles.example.test/styles/liberty' });

    expect(lastAsked().mapStyle).toBe('https://tiles.example.test/styles/liberty');
  });

  it('gives up only when there is no map at all, not for one missing square', async () => {
    const { onFail } = await renderCanvas();
    const fail = (target: unknown) =>
      lastAsked().onError?.({ type: 'error', target, error: new Error('no') } as never);

    fail({});
    expect(onFail).not.toHaveBeenCalled();

    fail(null);
    expect(onFail).toHaveBeenCalledOnce();
  });

  it('keeps north up', async () => {
    await renderCanvas();
    const touchZoomRotate = { disableRotation: vi.fn() };
    const keyboard = { disableRotation: vi.fn() };

    lastAsked().onLoad?.({ target: { touchZoomRotate, keyboard } } as never);

    expect(touchZoomRotate.disableRotation).toHaveBeenCalled();
    expect(keyboard.disableRotation).toHaveBeenCalled();
    expect(lastAsked()).toMatchObject({ dragRotate: false, touchPitch: false });
  });
});
