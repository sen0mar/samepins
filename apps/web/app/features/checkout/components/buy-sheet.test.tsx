import type { GuideViewer, PurchaseStatus } from '@samepins/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createRoutesStub, useLocation } from 'react-router';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { guidePreview } from '~/test/guide-preview';
import { guideViewer, refusedViewer } from '~/test/guide-viewer';
import { server } from '~/test/msw';
import { ME, problem } from '~/test/problem';
import { withProviders } from '~/test/providers';
import { BuyButton, BuySheetHost } from '..';

const PAGE = '/g/JapanTrip9/9-days-in-japan-on-a-budget';
const VIEWER = '*/api/v1/guides/:code/viewer';
const CHECKOUT = '*/api/v1/checkout';
const PURCHASE_ID = '019a0000-0000-7000-8000-0000000000bb';
const TICK = /I want immediate access/;

const user = userEvent.setup();

const answerViewer = (viewer: GuideViewer) => {
  server.use(http.get(VIEWER, () => HttpResponse.json(viewer)));
};

/** Keeps what is sent to the checkout, and answers with Stripe's page. */
function takeCheckouts() {
  const sent: unknown[] = [];
  server.use(
    http.post(CHECKOUT, async ({ request }) => {
      sent.push(await request.json());

      return HttpResponse.json({ checkoutUrl: 'https://checkout.stripe.test/1' });
    }),
  );

  return sent;
}

const BuyPage = () => (
  <>
    <p>at {useLocation().search || 'the page'}</p>
    <BuyButton size="lg" />
    <BuySheetHost guide={guidePreview()} language="en" />
  </>
);

async function open(search = '?buy=1') {
  const Stub = createRoutesStub([
    { path: '/g/:code/:slug', Component: BuyPage },
    { path: '/sign-in', Component: () => <p>signing in: {useLocation().search}</p> },
  ]);

  return render(await withProviders(<Stub initialEntries={[PAGE + search]} />));
}

const pay = () => user.click(screen.getByRole('button', { name: 'Pay securely with Stripe' }));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the buy sheet', () => {
  it('opens with the button and closes again, which the address says too', async () => {
    answerViewer(guideViewer());
    await open('');

    await user.click(screen.getByRole('button', { name: 'Buy' }));
    expect(await screen.findByRole('dialog', { name: 'Buy this guide' })).toBeVisible();
    expect(screen.getByText('at ?buy=1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('at the page')).toBeInTheDocument();
  });

  it('opens without loading the page again', async () => {
    const load = vi.fn(() => null);
    const Stub = createRoutesStub([
      { path: '/g/:code/:slug', loader: load, HydrateFallback: () => null, Component: BuyPage },
    ]);
    render(await withProviders(<Stub initialEntries={[PAGE]} />));
    answerViewer(guideViewer());

    await user.click(await screen.findByRole('button', { name: 'Buy' }));
    await screen.findByRole('dialog');

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('shows the price, the test notice and an empty box, easy to use for everyone', async () => {
    answerViewer(guideViewer());
    const { container } = await open();

    expect(await screen.findByLabelText(TICK)).not.toBeChecked();
    expect(screen.getByText('€8')).toBeInTheDocument();
    expect(screen.getByText('Online only, no download')).toBeInTheDocument();
    expect(screen.getByText('Test mode')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has no test notice once the money is real', async () => {
    answerViewer(guideViewer({ isTest: false }));
    await open();

    await screen.findByLabelText(TICK);
    expect(screen.queryByText('Test mode')).not.toBeInTheDocument();
  });
});

describe('paying', () => {
  it('needs the box to be ticked', async () => {
    const sent = takeCheckouts();
    answerViewer(guideViewer());
    await open();
    await screen.findByLabelText(TICK);

    await pay();

    expect(await screen.findByText('Tick the box to go on.')).toBeVisible();
    expect(sent).toEqual([]);
  });

  it("goes to Stripe's page with exactly the text that was shown", async () => {
    const sent = takeCheckouts();
    const viewer = guideViewer();
    answerViewer(viewer);
    await open();

    await user.click(await screen.findByLabelText(TICK));
    await pay();

    await waitFor(() => {
      expect(sent).toEqual([
        {
          guideCode: 'JapanTrip9',
          waiverTextId: viewer.waiverTextId,
          waiverAccepted: true,
          locale: 'en',
        },
      ]);
    });
  });

  it('asks where the buyer lives when that is not known', async () => {
    const sent = takeCheckouts();
    answerViewer(refusedViewer('residence_missing'));
    await open();
    await user.click(await screen.findByLabelText(TICK));

    await pay();
    expect(await screen.findByText('Choose your country.')).toBeVisible();

    await user.selectOptions(screen.getByLabelText('Country you live in'), 'Another country');
    expect(screen.getByText(/Not available in your country yet/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Pay securely with Stripe' })).toBeDisabled();

    await user.selectOptions(screen.getByLabelText('Country you live in'), 'Italy');
    await pay();
    await waitFor(() => {
      expect(sent).toMatchObject([{ residenceCountry: 'IT' }]);
    });
  });

  it('looks again when the API says no', async () => {
    answerViewer(guideViewer());
    await open();
    await user.click(await screen.findByLabelText(TICK));
    server.use(http.post(CHECKOUT, () => problem(403, 'CANNOT_BUY')));
    answerViewer(refusedViewer('owned'));

    await pay();

    expect(await screen.findByText('This guide is yours.')).toBeVisible();
  });

  it('says so when the payment is still being confirmed', async () => {
    answerViewer(guideViewer());
    await open();
    await user.click(await screen.findByLabelText(TICK));
    server.use(http.post(CHECKOUT, () => problem(409, 'PAYMENT_IN_PROGRESS')));

    await pay();

    expect(await screen.findByText(/still being confirmed/)).toBeVisible();
  });
});

describe('someone who cannot buy', () => {
  it('signs in first, and comes back to the open sheet', async () => {
    answerViewer(refusedViewer('sign_in'));
    await open();

    await user.click(await screen.findByRole('link', { name: 'Sign in to buy' }));

    const back = new URLSearchParams({ redirect: `${PAGE}?buy=1` }).toString();
    expect(screen.getByText(`signing in: ?${back}`)).toBeInTheDocument();
  });

  it.each([
    ['not_eu_location', /Not available in your country yet/],
    ['not_eu_residence', /Not available in your country yet/],
    ['own_guide', 'This is your guide.'],
    ['owned', 'This guide is yours.'],
    ['demo_real_guide', 'Demo accounts can’t buy real guides.'],
    ['seller_unavailable', 'This guide can’t be bought right now.'],
    ['suspended', 'This guide can’t be bought right now.'],
  ] as const)('reads why: %s', async (reason, text) => {
    answerViewer(refusedViewer(reason));
    await open();

    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Pay/ })).not.toBeInTheDocument();
  });

  it('sees what went wrong when the API is down', async () => {
    server.use(http.get(VIEWER, () => problem(500, 'INTERNAL')));
    await open();

    expect(await screen.findByText(/Something went wrong/)).toBeVisible();
  });
});

describe('a guide for adults', () => {
  const answerMe = (isAdult: boolean | null) => {
    server.use(http.get('*/api/v1/me', () => HttpResponse.json({ ...ME, isAdult })));
  };

  it('asks for the date of birth once, then goes on', async () => {
    answerMe(null);
    answerViewer(refusedViewer('age_needed'));
    server.use(
      http.put('*/api/v1/me/birth-date', () => {
        answerViewer(guideViewer());

        return HttpResponse.json({ ...ME, isAdult: true });
      }),
    );
    await open();

    await user.type(await screen.findByLabelText('Your date of birth'), '1990-05-17');
    await user.click(screen.getByRole('button', { name: 'Go on' }));

    expect(await screen.findByLabelText(TICK)).toBeVisible();
  });

  it('is not for people under 18', async () => {
    answerMe(false);
    answerViewer(refusedViewer('age_needed'));
    await open();

    expect(await screen.findByText(/You need to be 18 or older/)).toBeVisible();
  });
});

describe('back from paying', () => {
  const answerPurchase = (...statuses: PurchaseStatus[]) => {
    server.use(
      http.get('*/api/v1/purchases/:id', ({ params }) => {
        const status = statuses.length > 1 ? statuses.shift() : statuses[0];

        return HttpResponse.json({ id: params['id'], status });
      }),
    );
  };

  it('waits until the payment is confirmed', async () => {
    answerPurchase('pending', 'paid');
    await open(`?purchase=${PURCHASE_ID}`);

    expect(await screen.findByText('Confirming your payment…')).toBeVisible();
    expect(
      await screen.findByText(/Payment confirmed: this guide is yours/, {}, { timeout: 3000 }),
    ).toBeVisible();
  });

  it('keeps asking after a lost connection', async () => {
    answerPurchase('paid');
    server.use(http.get('*/api/v1/purchases/:id', () => HttpResponse.error(), { once: true }));
    await open(`?purchase=${PURCHASE_ID}`);

    expect(
      await screen.findByText(/Payment confirmed: this guide is yours/, {}, { timeout: 3000 }),
    ).toBeVisible();
  });

  it("doesn't show somebody else's purchase", async () => {
    server.use(http.get('*/api/v1/purchases/:id', () => problem(404, 'NOT_FOUND')));
    await open(`?purchase=${PURCHASE_ID}`);

    expect(await screen.findByText(/couldn’t find/)).toBeVisible();
  });

  it('says when it did not go through', async () => {
    answerPurchase('expired');
    await open(`?purchase=${PURCHASE_ID}`);

    expect(await screen.findByText(/didn’t go through/)).toBeVisible();
  });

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
