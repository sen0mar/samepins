import { loadResources } from '@samepins/i18n';
import type { SellerStatus } from '@samepins/shared';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { SellPage } from '~/features/sellers';
import { server } from '~/test/msw';
import { ME, problem } from '~/test/problem';
import { withProviders } from '~/test/providers';
import { headers, meta } from './sell';

const AGREEMENT = {
  id: '0198c0de-0000-7000-8000-00000000000b',
  kind: 'seller_agreement',
  version: 1,
  locale: 'en',
  body: 'Between you and us.\n\n## Money\n\n- We keep 20%.',
  publishedAt: '2026-12-30T00:00:00.000Z',
};

const AT_STRIPE = 'https://connect.stripe.com/setup/1';

let sent: { path: string; body: unknown }[];

/** What the page sends, in order; both ways to Stripe answer with its page. */
const keep = async ({ request }: { request: Request }) => {
  sent.push({ path: new URL(request.url).pathname, body: await request.json() });

  return HttpResponse.json({ onboardingUrl: AT_STRIPE });
};

const answerSeller = (account: SellerStatus['account'], isTest = true) => {
  server.use(http.get('*/api/v1/seller', () => HttpResponse.json({ isTest, account })));
};

const answerMe = (change: object) => {
  server.use(http.get('*/api/v1/me', () => HttpResponse.json({ ...ME, ...change })));
};

beforeEach(() => {
  sent = [];
  answerSeller(null);
  answerMe({});
  server.use(
    http.get('*/api/v1/public/legal/seller_agreement', () => HttpResponse.json(AGREEMENT)),
    http.post('*/api/v1/seller', keep),
    http.post('*/api/v1/seller/onboarding-link', keep),
  );
});

async function open() {
  const leaveFor = vi.fn();
  const page = render(await withProviders(<SellPage language="en" leaveFor={leaveFor} />));

  return { ...page, leaveFor };
}

const submit = async () =>
  userEvent.click(await screen.findByRole('button', { name: 'Go on to Stripe' }));

const acceptAsPrivate = async () => {
  await userEvent.selectOptions(await screen.findByLabelText('Country you live in'), 'Spain');
  await userEvent.click(await screen.findByRole('radio', { name: 'A private person' }));
  await userEvent.click(screen.getByRole('checkbox', { name: /accept the seller agreement/ }));
};

describe('someone who wants to sell', () => {
  it('reads what they earn and the rules, and that nothing is real yet', async () => {
    const { container } = await open();

    expect(await screen.findByText(/keep 80% of it without VAT/)).toBeInTheDocument();
    expect(screen.getByText('Test mode')).toBeInTheDocument();
    expect(await screen.findByText('Read the seller agreement')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('learns what buyers see about them, and how to keep their phone number private', async () => {
    await open();

    expect(await screen.findByText('What buyers see about you')).toBeInTheDocument();
    expect(screen.getByText(/Turn off showing it on receipts and invoices/)).toBeInTheDocument();
  });

  it('accepts the agreement and goes on at Stripe', async () => {
    const { leaveFor } = await open();
    await acceptAsPrivate();
    await submit();

    await waitFor(() => {
      expect(leaveFor).toHaveBeenCalledWith(AT_STRIPE);
    });
    expect(sent).toEqual([
      {
        path: '/api/v1/seller',
        body: {
          sellerType: 'private',
          country: 'ES',
          agreementTextId: AGREEMENT.id,
          locale: 'en',
        },
      },
    ]);
  });

  it('is asked for what is missing, and nothing is ticked for them', async () => {
    const { leaveFor } = await open();
    await submit();

    expect(await screen.findByText('Choose how you sell.')).toBeInTheDocument();
    expect(screen.getByText('Choose your country.')).toBeInTheDocument();
    expect(screen.getByText('Accept the seller agreement to go on.')).toBeInTheDocument();
    expect(sent).toEqual([]);
    expect(leaveFor).not.toHaveBeenCalled();
  });

  it('cannot go on as a business yet', async () => {
    await open();
    await userEvent.click(await screen.findByRole('radio', { name: 'A business' }));

    expect(await screen.findByText(/Not available yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go on to Stripe' })).toBeDisabled();
  });

  it('sees no test notice once the money is real', async () => {
    answerSeller(null, false);
    await open();

    expect(await screen.findByText('Start selling')).toBeInTheDocument();
    expect(screen.queryByText('Test mode')).not.toBeInTheDocument();
  });

  it('learns why it did not work', async () => {
    server.use(http.post('*/api/v1/seller', () => problem(409, 'AGREEMENT_CHANGED')));
    await open();
    await acceptAsPrivate();
    await submit();

    expect(await screen.findByText(/agreement has changed/)).toBeInTheDocument();
  });
});

describe('the birth date', () => {
  const giveBirthDate = async () =>
    userEvent.type(await screen.findByLabelText('Your date of birth'), '1990-05-17');

  it('is asked once, before going on at Stripe', async () => {
    answerMe({ isAdult: null });
    server.use(
      http.put('*/api/v1/me/birth-date', async ({ request }) => {
        sent.push({ path: '/api/v1/me/birth-date', body: await request.json() });

        return HttpResponse.json({ ...ME, isAdult: true });
      }),
    );
    const { leaveFor } = await open();
    await giveBirthDate();
    await acceptAsPrivate();
    await submit();

    await waitFor(() => {
      expect(leaveFor).toHaveBeenCalledWith(AT_STRIPE);
    });
    expect(sent[0]).toEqual({ path: '/api/v1/me/birth-date', body: { birthDate: '1990-05-17' } });
    expect(sent[1]?.path).toBe('/api/v1/seller');
  });

  it('shows the way out when it shows somebody under 18', async () => {
    answerMe({ isAdult: null });
    server.use(
      http.put('*/api/v1/me/birth-date', () => HttpResponse.json({ ...ME, isAdult: false })),
    );
    const { leaveFor } = await open();
    await giveBirthDate();
    await acceptAsPrivate();
    await submit();

    expect(await screen.findByText(/You need to be 18 or older to sell/)).toBeInTheDocument();
    expect(leaveFor).not.toHaveBeenCalled();
  });

  it('is pointed at when it cannot be right', async () => {
    answerMe({ isAdult: null });
    server.use(http.put('*/api/v1/me/birth-date', () => problem(400, 'VALIDATION_FAILED')));
    await open();
    await giveBirthDate();
    await acceptAsPrivate();
    await submit();

    expect(await screen.findByText('Check your date of birth.')).toBeInTheDocument();
  });

  it('is not asked again of somebody known to be under 18', async () => {
    answerMe({ isAdult: false });
    await open();

    expect(await screen.findByText(/You need to be 18 or older to sell/)).toBeInTheDocument();
    expect(screen.queryByText('Start selling')).not.toBeInTheDocument();
    expect(screen.queryByText('What buyers see about you')).not.toBeInTheDocument();
  });
});

describe('a seller coming back from Stripe', () => {
  it('sees that they are done and can take payments', async () => {
    answerSeller({ onboardingStatus: 'complete', chargesEnabled: true, payoutsEnabled: true });
    const { container } = await open();

    expect(await screen.findByText('Done: you can sell')).toBeInTheDocument();
    expect(screen.getByText('Payments from buyers').nextSibling).toHaveTextContent('On');
    expect(screen.getByRole('link', { name: 'Open your Stripe dashboard' })).toHaveAttribute(
      'href',
      'https://dashboard.stripe.com',
    );
    expect(screen.getByText(/turn off the emails for successful payments/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('waits while Stripe checks, and can look again', async () => {
    answerSeller({ onboardingStatus: 'pending', chargesEnabled: false, payoutsEnabled: false });
    await open();
    expect(await screen.findByText('Pending: Stripe is checking')).toBeInTheDocument();
    expect(screen.getByText('Payments from buyers').nextSibling).toHaveTextContent('Not yet');

    answerSeller({ onboardingStatus: 'complete', chargesEnabled: true, payoutsEnabled: true });
    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));

    expect(await screen.findByText('Done: you can sell')).toBeInTheDocument();
  });

  it.each(['action_needed', 'not_started'] as const)(
    'goes on where they stopped: %s',
    async (onboardingStatus) => {
      answerSeller({ onboardingStatus, chargesEnabled: false, payoutsEnabled: false });
      const { leaveFor } = await open();
      expect(await screen.findByText('Action needed')).toBeInTheDocument();
      expect(screen.getByText('What buyers see about you')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Continue setup' }));

      await waitFor(() => {
        expect(leaveFor).toHaveBeenCalledWith(AT_STRIPE);
      });
      expect(sent).toEqual([{ path: '/api/v1/seller/onboarding-link', body: { locale: 'en' } }]);
    },
  );

  it('is told when selling is not available', async () => {
    server.use(http.get('*/api/v1/seller', () => problem(503, 'SERVICE_UNAVAILABLE')));
    await open();

    expect(await screen.findByText(/isn’t available right now/)).toBeInTheDocument();
  });
});

describe('the page', () => {
  it('is never stored by a cache nor listed by a search engine', async () => {
    const { sell } = await loadResources('en', ['sell']);
    const tags = meta({ loaderData: { i18n: { sell } } } as unknown as Parameters<typeof meta>[0]);

    expect(headers()['Cache-Control']).toBe('private, no-store');
    expect(tags).toContainEqual({ title: 'Sell your trips · Samepins' });
    expect(tags).toContainEqual({ name: 'robots', content: 'noindex' });
  });
});
