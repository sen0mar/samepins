import { act, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withI18n } from '~/test/i18n';
import type { MapCanvasProps } from './map-canvas';
import { WorldMap } from './world-map';

// The real one needs a graphics card. Its style has its own tests, and Storybook shows it.
const canvas = vi.hoisted(() => ({ load: vi.fn<() => Promise<unknown>>() }));

vi.mock('./load-map-canvas', () => ({ loadMapCanvas: canvas.load }));

const place = { latitude: 38.71, longitude: -9.14, zoom: 12 };

/** The browser telling us that the map comes into view. */
let comeIntoView: () => void;

function FakeCanvas({ label, onFail }: MapCanvasProps) {
  return (
    <div role="region" aria-label={label}>
      <button type="button" onClick={onFail}>
        break
      </button>
    </div>
  );
}

async function renderMap() {
  return render(await withI18n(<WorldMap label="Map of the trip" view={place} className="h-80" />));
}

describe('WorldMap', () => {
  beforeEach(() => {
    canvas.load.mockReset().mockResolvedValue(FakeCanvas);

    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();

        constructor(tell: (entries: { isIntersecting: boolean }[]) => void) {
          comeIntoView = () => {
            tell([{ isIntersecting: true }]);
          };
        }
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps its place, and loads nothing until it comes into view', async () => {
    const { container } = await renderMap();

    expect(container.firstChild).toHaveClass('h-80');
    expect(canvas.load).not.toHaveBeenCalled();
  });

  it('shows the map once it comes into view', async () => {
    const { container } = await renderMap();

    act(() => {
      comeIntoView();
    });

    expect(await screen.findByRole('region', { name: 'Map of the trip' })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('says so when its code cannot be loaded, and the page goes on', async () => {
    canvas.load.mockRejectedValue(new Error('offline'));
    await renderMap();

    act(() => {
      comeIntoView();
    });

    expect(await screen.findByText('The map can’t be shown right now.')).toBeVisible();
  });

  it('says so when the browser cannot draw it', async () => {
    await renderMap();

    act(() => {
      comeIntoView();
    });

    const breakIt = await screen.findByRole('button', { name: 'break' });

    act(() => {
      breakIt.click();
    });

    expect(screen.getByText('The map can’t be shown right now.')).toBeVisible();
  });
});
