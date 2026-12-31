import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guidePreview } from '~/test/guide-preview';
import { withI18n } from '~/test/i18n';
import type { MapArea, MapPin, MapView } from '~/features/map';
import { GuidePreviewPage } from './guide-preview-page';

interface Marks {
  pins: MapPin[];
  areas: MapArea[];
  view: MapView;
}

// The map has its own tests: this page only says what is on it.
const map = vi.hoisted(() => vi.fn<(props: Marks) => null>(() => null));

vi.mock('~/features/map', () => ({ WorldMap: map }));

const show = async (change?: Parameters<typeof guidePreview>[0]) =>
  render(
    await withI18n(
      <MemoryRouter>
        <GuidePreviewPage guide={guidePreview(change)} />
      </MemoryRouter>,
    ),
  );

beforeEach(() => {
  map.mockClear();
});

describe('the guide page', () => {
  it('has what someone needs to decide, and is easy to use for everyone', async () => {
    const { container } = await show();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/9 days in Japan/);
    expect(screen.getByText('Apr 2026')).toBeInTheDocument();
    expect(screen.getByText('≈ €1,200 per person')).toBeInTheDocument();
    expect(screen.getByText('Private seller')).toBeInTheDocument();
    expect(screen.queryByText('18+')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('says the conditions next to the price and the button to buy', async () => {
    await show();

    // The card of wide screens, and the bar of phones: only one of them shows.
    for (const text of [
      '€8',
      /Instant access/,
      /Online only/,
      /All sales are final, except if a guide isn’t as described/,
    ]) {
      expect(screen.getAllByText(text)).toHaveLength(2);
    }
    expect(screen.getAllByRole('button', { name: 'Buy' })).toHaveLength(2);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('marks a guide for adults', async () => {
    await show({ isAdult: true });

    expect(screen.getByText('18+')).toBeInTheDocument();
  });

  it('writes the texts of the seller in their own language', async () => {
    await show({ language: 'pt', title: 'Nove dias' });

    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'pt');
    expect(screen.getByText('Portuguese')).toBeInTheDocument();
  });
});

describe('the days', () => {
  it('show free stops in full, with the price as it was paid', async () => {
    await show();
    const [first, second, ...others] = screen.getAllByRole('article');

    expect(others).toHaveLength(0);
    expect(first).toHaveTextContent('Free');
    expect(second).toHaveTextContent('¥2,500 ≈ €16 per person');
    expect(screen.getAllByRole('img', { name: 'Photo of Senso-ji at 6 am' })).toHaveLength(2);
  });

  it('show the others as a number per city', async () => {
    await show();

    expect(screen.getByText('+ 2 more stops in Tokyo')).toBeInTheDocument();
    expect(screen.getByText('Kyoto · 3 stops')).toBeInTheDocument();
    expect(screen.getByText('Nara · 1 stop')).toBeInTheDocument();
    expect(screen.getByText('2 stops free to preview · 6 more unlock when you buy')).toBeVisible();
  });
});

it('puts exact pins and rough areas on the map, all in view', async () => {
  await show();

  const { pins, areas, view } = map.mock.lastCall?.[0] ?? {};
  expect(pins?.map(({ number, day }) => [number, day])).toEqual([
    [1, 1],
    [2, 1],
  ]);
  expect(areas).toHaveLength(3);
  expect(view).toEqual({ bounds: [135.75, 34.7, 139.7967, 35.7148] });
});
