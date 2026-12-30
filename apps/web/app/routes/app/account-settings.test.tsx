import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createRoutesStub, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { browserQueryClient } from '~/lib/query-client';
import { hasSignedIn, rememberSignedIn } from '~/lib/session';
import { server } from '~/test/msw';
import { ME, problem } from '~/test/problem';
import { withProviders } from '~/test/providers';
import Account, { headers, meta } from './account-settings';
import AppLayout, { clientLoader } from './signed-in-layout';

const loaderData = { language: 'en', siteKey: 'key', i18n: {} };

beforeEach(() => {
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json(ME)),
    http.get('*/api/v1/me/sign-in-methods', () =>
      HttpResponse.json({ password: true, google: false }),
    ),
    http.post('*/api/auth/sign-out', () => HttpResponse.json({ status: 'ok' })),
  );
});

afterEach(() => {
  localStorage.clear();
  browserQueryClient.clear();
});

function Where() {
  const { pathname, search } = useLocation();

  return (
    <p>
      at {pathname}
      {search}
    </p>
  );
}

async function open(address = '/account') {
  const Stub = createRoutesStub([
    {
      path: '/:lang?',
      Component: AppLayout,
      loader: clientLoader as never,
      HydrateFallback: () => null,
      children: [{ path: 'account', Component: Account as never, loader: () => loaderData }],
    },
    { path: '/sign-in', Component: Where },
    { path: '/es/sign-in', Component: Where },
  ]);

  return render(await withProviders(<Stub initialEntries={[address]} />, browserQueryClient));
}

describe('the account page', () => {
  it('shows who is signed in, and their password settings', async () => {
    const { container } = await open();

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Your account');
    expect(await screen.findByText('ana@example.com')).toBeInTheDocument();
    expect(await screen.findByLabelText('Current password')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sell your trips' })).toHaveAttribute('href', '/sell');
    expect(hasSignedIn()).toBe(true);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has no password settings in a demo account', async () => {
    server.use(http.get('*/api/v1/me', () => HttpResponse.json({ ...ME, isDemo: true })));
    await open();

    expect(await screen.findByText('ana@example.com')).toBeInTheDocument();
    expect(screen.queryByText('Password and sign-in')).not.toBeInTheDocument();
  });

  it('is never stored by a cache nor listed by a search engine', () => {
    const tags = meta({
      loaderData: { title: 'Your account' },
    } as unknown as Parameters<typeof meta>[0]);

    expect(headers()['Cache-Control']).toBe('private, no-store');
    expect(tags).toContainEqual({ title: 'Your account · Samepins' });
    expect(tags).toContainEqual({ name: 'robots', content: 'noindex' });
  });
});

describe('the pages for signed-in people', () => {
  it.each([
    ['/account', 'at /sign-in?redirect=%2Faccount'],
    ['/es/account', 'at /es/sign-in?redirect=%2Fes%2Faccount'],
  ])('send a visitor of %s to sign in, and then back', async (address, expected) => {
    server.use(http.get('*/api/v1/me', () => problem(401, 'UNAUTHENTICATED')));
    rememberSignedIn();

    await open(address);

    expect(await screen.findByText(expected)).toBeInTheDocument();
    expect(hasSignedIn()).toBe(false);
  });

  it('are left on signing out', async () => {
    await open();

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText(/^at \/sign-in/)).toBeInTheDocument();
  });
});
