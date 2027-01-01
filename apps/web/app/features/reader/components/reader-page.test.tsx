import type { FullGuide, PurchaseStatus } from '@samepins/shared';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createRoutesStub, useLocation } from 'react-router';
import { axe } from 'vitest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapPin } from '~/features/map';
import { createQueryClient } from '~/lib/query-client';
import { fullGuide } from '~/test/full-guide';
import { server } from '~/test/msw';
import { problem } from '~/test/problem';
import { withProviders } from '~/test/providers';
import { ReaderPage } from '..';

interface MapProps {
  pins: MapPin[];
  activeDay?: number;
  selected?: number;
  onSelect: (number: number) => void;
  isFullScreen: boolean;
}

// The map has its own tests: this page only says what is on it, and listens to its pins.
const map = vi.hoisted(() => vi.fn<(props: MapProps) => null>(() => null));

vi.mock('~/features/map', () => ({ WorldMap: map }));

const GUIDE = '*/api/v1/library/guides/:code';
const PURCHASE = '*/api/v1/purchases/:id';
const PURCHASE_ID = '019a0000-0000-7000-8000-0000000000bb';
const PAGE = '/library/g/JapanTrip9/9-days-in-japan-on-a-budget';

const user = userEvent.setup();
const scrollIntoView = vi.fn();

const answerGuide = (guide: FullGuide = fullGuide()) => {
  server.use(http.get(GUIDE, () => HttpResponse.json(guide)));
};

function Page() {
  return (
    <>
      <p>at {useLocation().search || 'the page'}</p>
      <ReaderPage code="JapanTrip9" />
    </>
  );
}

async function open(search = '', cache = createQueryClient()) {
  const Stub = createRoutesStub([{ path: '/library/g/:code/:slug', Component: Page }]);

  return render(await withProviders(<Stub initialEntries={[PAGE + search]} />, cache));
}

/** What the map was last told. */
const onMap = () => {
  const props = map.mock.lastCall?.[0];
  if (!props) throw new Error('There is no map');

  return props;
};

beforeEach(() => {
  map.mockClear();
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a bought guide', () => {
  it('opens on the whole trip, with every tip and every pin', async () => {
    answerGuide();
    const { container } = await open();

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/9 days in Japan/);
    expect(screen.getByText('by Maya')).toBeVisible();
    expect(screen.getByText('Get an IC card at the airport.')).toBeVisible();
    expect(screen.getByText('Eat at the station.')).toBeVisible();
    expect(onMap().pins.map(({ number, day }) => [number, day])).toEqual([
      [1, 1],
      [2, 1],
      [3, 2],
    ]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows a day in full, and keeps it in the address', async () => {
    answerGuide();
    const { container } = await open();

    await user.click(await screen.findByRole('tab', { name: 'Day 1' }));

    expect(screen.getByText('at ?day=1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Temples and alleys');
    expect(screen.getByText('Start early.')).toBeVisible();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(onMap().activeDay).toBe(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens on the day of the address, also one without a title or without stops', async () => {
    answerGuide();
    const { unmount } = await open('?day=2');
    expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent('Day 2');
    unmount();

    await open('?day=3');
    expect(await screen.findByText('No stops on this day.')).toBeVisible();
  });

  it('brings the tab of the open day into view', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.textContent === 'Day 2' ? 500 : 0;
    });
    answerGuide();
    await open('?day=2');

    expect((await screen.findByRole('tablist')).scrollLeft).toBe(500);
  });

  it('opens on the whole trip when there is no such day', async () => {
    answerGuide();
    await open('?day=99');

    expect(await screen.findByRole('tab', { name: 'Whole trip' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('leads to the exact spot in Google Maps', async () => {
    answerGuide();
    await open('?day=2');

    const link = await screen.findByRole('link', { name: 'Open in Google Maps: Fushimi Inari' });
    expect(link).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=34.9671%2C135.7727',
    );
    expect(link).toHaveAttribute('rel', 'noreferrer');
  });

  it('has no map when the trip has no stops', async () => {
    answerGuide(fullGuide({ days: [{ number: 1, title: null, notes: null, stops: [] }] }));
    await open();

    await screen.findByRole('heading', { level: 1 });
    expect(map).not.toHaveBeenCalled();
  });
});

describe('the map and the list', () => {
  it('a stop of the list stands out on the map, which comes back if it was folded', async () => {
    answerGuide();
    await open('?day=1');
    await user.click(await screen.findByRole('button', { name: 'Hide the map' }));
    expect(screen.getByRole('button', { name: 'Show the map' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Show on the map: Omoide Yokocho' }));

    expect(onMap().selected).toBe(2);
    expect(screen.getByRole('button', { name: 'Hide the map' })).toBeVisible();
  });

  it('a stop of the list goes back to a map that has scrolled away', async () => {
    answerGuide();
    await open('?day=1');
    const button = await screen.findByRole('button', { name: 'Show on the map: Omoide Yokocho' });
    const place = screen.getByRole('region', { name: 'Map of the trip' }).parentElement;

    await user.click(button);
    expect(scrollIntoView).not.toHaveBeenCalled();

    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, -500, 9, 9),
    );
    await user.click(button);
    expect(scrollIntoView.mock.contexts).toEqual([place]);
  });

  it('a pin opens its day, at its stop', async () => {
    answerGuide();
    await open();
    await screen.findByRole('heading', { level: 1 });

    act(() => {
      onMap().onSelect(3);
    });

    expect(await screen.findByText('at ?day=2')).toBeInTheDocument();
    const stop = screen.getByRole('article').closest('li');
    expect(stop).toHaveAttribute('aria-current', 'true');
    expect(scrollIntoView.mock.contexts).toContain(stop);
  });

  it('keeps its place and the keyboard while it is on the full screen', async () => {
    answerGuide();
    await open('?day=1');
    const tabs = await screen.findByRole('tablist');
    const place = screen.getByRole('region', { name: 'Map of the trip' }).parentElement;

    await user.click(screen.getByRole('button', { name: 'Show the map on the full screen' }));
    expect(place).toHaveClass('h-56');
    expect(tabs.closest('[inert]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Close the full screen' }).closest('[inert]')).toBe(
      null,
    );

    await user.keyboard('{Escape}');
    expect(document.querySelector('[inert]')).toBeNull();
  });

  it('opens on the full screen, and closes with Escape or a pin', async () => {
    answerGuide();
    await open('?day=1');

    await user.click(
      await screen.findByRole('button', { name: 'Show the map on the full screen' }),
    );
    expect(onMap().isFullScreen).toBe(true);
    await user.keyboard('{Escape}');
    expect(onMap().isFullScreen).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Show the map on the full screen' }));
    act(() => {
      onMap().onSelect(1);
    });
    expect(onMap().isFullScreen).toBe(false);
  });
});

describe('the photos', () => {
  it('open on the full screen, one at a time', async () => {
    answerGuide();
    await open('?day=1');

    const [, second] = await screen.findAllByRole('button', { name: /Enlarge photo/ });
    if (second) await user.click(second);

    const viewer = within(screen.getByRole('dialog'));
    expect(viewer.getAllByRole('img')).toHaveLength(2);
    await user.click(viewer.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks for new links when one fails after hours, but not for a broken photo', async () => {
    const asked = vi.fn();
    server.use(
      http.get(GUIDE, () => {
        asked();

        return HttpResponse.json(fullGuide());
      }),
    );
    await open('?day=2');
    const photo = await screen.findByRole('img', { name: 'Photo of Fushimi Inari' });

    fireEvent.error(photo);
    expect(asked).toHaveBeenCalledTimes(1);

    const inThirteenHours = Date.now() + 13 * 60 * 60 * 1000;
    vi.spyOn(Date, 'now').mockReturnValue(inThirteenHours);
    fireEvent.error(photo);
    await waitFor(() => {
      expect(asked).toHaveBeenCalledTimes(2);
    });
  });
});

describe('a guide that is not theirs', () => {
  it('says so, and leads to its public page', async () => {
    server.use(http.get(GUIDE, () => problem(404, 'NOT_FOUND')));
    await open();

    expect(await screen.findByText('This guide isn’t in your library')).toBeVisible();
    expect(screen.getByRole('link', { name: 'See the guide’s page' })).toHaveAttribute(
      'href',
      '/g/JapanTrip9',
    );
    expect(map).not.toHaveBeenCalled();
  });
});

describe('back from paying', () => {
  /** The guide only opens once the payment has arrived, as in the real API. */
  const answerPurchase = (...statuses: PurchaseStatus[]) => {
    let status: PurchaseStatus | undefined;
    server.use(
      http.get(PURCHASE, ({ params }) => {
        status = statuses.length > 1 ? statuses.shift() : statuses[0];

        return HttpResponse.json({ id: params['id'], status });
      }),
      http.get(GUIDE, () =>
        status === 'paid' ? HttpResponse.json(fullGuide()) : problem(404, 'NOT_FOUND'),
      ),
    );
  };

  const findConfirmedGuide = async () => {
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 3000 })).toHaveTextContent(
      /9 days in Japan/,
    );
    expect(screen.getByText(/Payment confirmed: this guide is yours/)).toBeVisible();
  };

  it('waits until the payment is confirmed, then opens the guide', async () => {
    answerPurchase('pending', 'paid');
    await open(`?purchase=${PURCHASE_ID}`);

    expect(await screen.findByText('Confirming your payment…')).toBeVisible();
    await findConfirmedGuide();
  });

  it('keeps asking after a lost connection', async () => {
    answerPurchase('paid');
    server.use(http.get(PURCHASE, () => HttpResponse.error(), { once: true }));
    await open(`?purchase=${PURCHASE_ID}`);

    await findConfirmedGuide();
  });

  it("doesn't show somebody else's purchase", async () => {
    answerPurchase('pending');
    server.use(http.get(PURCHASE, () => problem(404, 'NOT_FOUND')));
    await open(`?purchase=${PURCHASE_ID}`);

    expect(await screen.findByText(/couldn’t find/)).toBeVisible();
  });

  it('says when it did not go through, and leads to where they can try again', async () => {
    answerPurchase('expired');
    await open(`?purchase=${PURCHASE_ID}`);

    expect(await screen.findByText(/didn’t go through/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'See the guide’s page' })).toHaveAttribute(
      'href',
      '/g/JapanTrip9',
    );
  });

  // Refunded, or paid for a guide that was taken down since.
  it.each(['refunded', 'paid'] as const)(
    'looks once more, not forever, when a %s purchase opens no guide',
    async (status) => {
      const asked = vi.fn();
      server.use(
        http.get(PURCHASE, () => HttpResponse.json({ id: PURCHASE_ID, status })),
        http.get(GUIDE, () => {
          asked();

          return problem(404, 'NOT_FOUND');
        }),
      );
      await open(`?purchase=${PURCHASE_ID}`);

      expect(await screen.findByText('This guide isn’t in your library')).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(asked).toHaveBeenCalledTimes(2);
    },
  );

  it('promises an email when it takes long', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
    answerPurchase('pending');
    await open(`?purchase=${PURCHASE_ID}`);
    await screen.findByText('Confirming your payment…');

    await vi.advanceTimersByTimeAsync(30_000);
    vi.useRealTimers();

    expect(await screen.findByText(/Still processing. We’ll email you/)).toBeVisible();
  });
});
