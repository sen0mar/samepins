import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderToString } from 'react-dom/server';
import { createRoutesStub } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { hasSignedIn, rememberSignedIn } from '~/lib/session';
import { server } from '~/test/msw';
import { problem } from '~/test/problem';
import { withProviders } from '~/test/providers';
import ResetPassword, { headers, meta } from './reset-password';

const RESET = '*/api/auth/reset-password';
const PASSWORD = 'four quiet blue lamps';
const LINK = '/reset-password#token=abc123';

const loaderData = { language: 'en', i18n: {} };

let sent: unknown[] = [];

beforeEach(() => {
  sent = [];
  server.use(
    http.post(RESET, async ({ request }) => {
      sent.push(await request.json());

      return HttpResponse.json({ status: 'ok' });
    }),
  );
});

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

async function open(address: string) {
  window.history.replaceState(null, '', address);
  const Stub = createRoutesStub([
    {
      path: '/reset-password',
      Component: ResetPassword,
      loader: () => loaderData,
      HydrateFallback: () => null,
    },
  ]);

  return render(await withProviders(<Stub initialEntries={[address]} />));
}

async function choose(password = PASSWORD, repeated = password) {
  await userEvent.type(await screen.findByLabelText('New password'), password);
  await userEvent.type(screen.getByLabelText('Confirm password'), repeated);
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
}

const newLink = () => screen.findByRole('link', { name: 'Send a new link' });

describe('the page of an emailed reset link', () => {
  it('takes the token out of the address bar at once, and still knows it', async () => {
    const { container } = await open(LINK);

    expect(await screen.findByLabelText('New password')).toBeInTheDocument();
    expect(window.location.href).not.toContain('abc123');
    expect(await axe(container)).toHaveNoViolations();

    await choose();

    expect(await screen.findByRole('heading', { name: 'Password changed' })).toHaveFocus();
    expect(sent).toEqual([{ token: 'abc123', newPassword: PASSWORD }]);
  });

  it('then knows that nobody is signed in here any more, and leads to signing in', async () => {
    rememberSignedIn();
    await open(LINK);

    await choose();

    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/sign-in',
    );
    expect(hasSignedIn()).toBe(false);
  });

  it('refuses two different passwords without using up the link', async () => {
    await open(LINK);

    await choose(PASSWORD, `${PASSWORD}!`);

    await vi.waitFor(() => {
      expect(screen.getByLabelText('Confirm password')).toBeInvalid();
    });
    expect(sent).toEqual([]);
  });

  it('shows a leaked password under its field, for another try', async () => {
    server.use(http.post(RESET, () => problem(422, 'PASSWORD_COMPROMISED')));
    await open(LINK);

    await choose();

    await vi.waitFor(() => {
      expect(screen.getByLabelText('New password')).toBeInvalid();
    });
    expect(screen.getByLabelText('New password')).toHaveValue(PASSWORD);
  });

  it('offers a new link if this one no longer works', async () => {
    server.use(http.post(RESET, () => problem(400, 'INVALID_RESET_LINK')));
    const { container } = await open(LINK);

    await choose();

    expect(await newLink()).toHaveAttribute('href', '/sign-in?forgot=1');
    expect(screen.getByRole('heading', { name: 'This link has expired' })).toHaveFocus();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('offers a new link if the address has no token', async () => {
    await open('/reset-password');

    expect(await newLink()).toBeInTheDocument();
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
  });

  it('has no form until its code runs: a plain one would put the password in the address', async () => {
    const Stub = createRoutesStub([{ path: '/reset-password', Component: ResetPassword }]);
    const page = (
      <Stub
        initialEntries={['/reset-password']}
        hydrationData={{ loaderData: { '0': loaderData } }}
      />
    );

    const html = renderToString(await withProviders(page));

    expect(html).toContain('</h1>');
    expect(html).not.toMatch(/<form|<input|expired/);
  });

  it('is never stored, listed, nor named to another site', () => {
    const tags = meta({
      loaderData: { i18n: { auth: { reset: { title: 'Choose' } } } },
    } as unknown as Parameters<typeof meta>[0]);

    expect(headers()).toEqual({
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    });
    expect(tags).toContainEqual({ name: 'robots', content: 'noindex' });
  });
});
