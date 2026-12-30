import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { server } from '~/test/msw';
import { problem } from '~/test/problem';
import { withProviders } from '~/test/providers';
import { PasswordSection } from './password-section';

vi.mock('~/lib/turnstile', () => ({
  useBotCheck: () => ({
    containerRef: { current: null },
    getToken: () => Promise.resolve('person'),
  }),
}));

const CHANGE = '*/api/auth/change-password';
const CURRENT = 'three pins and a map';
const NEW = 'four quiet blue lamps';

let sent: unknown[] = [];

const answer = (path: string, response = () => HttpResponse.json({ status: 'ok' })) =>
  http.post(path, async ({ request }) => {
    sent.push(await request.json());

    return response();
  });

const signInWith = (methods: { password: boolean; google: boolean }) => {
  server.use(http.get('*/api/v1/me/sign-in-methods', () => HttpResponse.json(methods)));
};

beforeEach(() => {
  sent = [];
  signInWith({ password: true, google: false });
  server.use(answer(CHANGE), answer('*/api/auth/request-password-reset'));
});

const renderSection = async () =>
  render(
    await withProviders(<PasswordSection email="ana@example.com" language="en" siteKey="key" />),
  );

async function tryToChange(password = NEW, repeated = password) {
  await userEvent.type(await screen.findByLabelText('Current password'), CURRENT);
  await userEvent.type(screen.getByLabelText('New password'), password);
  await userEvent.type(screen.getByLabelText('Confirm password'), repeated);
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
}

describe('changing the password', () => {
  it('sends both passwords, says that the other devices are out, and empties the form', async () => {
    const { container } = await renderSection();

    await tryToChange();

    expect(await screen.findByText(/Your other devices are signed out/)).toBeInTheDocument();
    expect(sent).toEqual([{ currentPassword: CURRENT, newPassword: NEW }]);
    for (const label of ['Current password', 'New password', 'Confirm password']) {
      expect(screen.getByLabelText(label)).toHaveValue('');
    }
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows a wrong current password under its field', async () => {
    server.use(answer(CHANGE, () => problem(400, 'WRONG_PASSWORD') as never));
    await renderSection();

    await tryToChange();

    await vi.waitFor(() => {
      expect(screen.getByLabelText('Current password')).toBeInvalid();
    });
    expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription(
      /not your current password/,
    );
    expect(screen.getByLabelText('New password')).toBeValid();
  });

  it('shows a leaked password under the new one', async () => {
    server.use(answer(CHANGE, () => problem(422, 'PASSWORD_COMPROMISED') as never));
    await renderSection();

    await tryToChange();

    await vi.waitFor(() => {
      expect(screen.getByLabelText('New password')).toBeInvalid();
    });
    expect(screen.getByLabelText('New password')).toHaveAccessibleDescription(/leak/);
  });

  it('refuses two different new passwords without asking the API', async () => {
    await renderSection();

    await tryToChange(NEW, `${NEW}!`);

    await vi.waitFor(() => {
      expect(screen.getByLabelText('Confirm password')).toBeInvalid();
    });
    expect(sent).toEqual([]);
  });

  it('lets password managers tell the two passwords apart', async () => {
    await renderSection();

    expect(await screen.findByLabelText('Current password')).toHaveAttribute(
      'autocomplete',
      'current-password',
    );
    expect(screen.getByLabelText('New password')).toHaveAttribute('autocomplete', 'new-password');
  });
});

describe('the reset link', () => {
  it('goes to the address of the account', async () => {
    await renderSection();

    await userEvent.click(await screen.findByRole('button', { name: 'Email me a reset link' }));

    expect(await screen.findByText(/We’ve sent a link to ana@example.com/)).toBeInTheDocument();
    expect(sent).toEqual([{ email: 'ana@example.com', captchaToken: 'person' }]);
  });

  it('is how an account with only Google sets a password', async () => {
    signInWith({ password: false, google: true });
    const { container } = await renderSection();

    await userEvent.click(await screen.findByRole('button', { name: 'Set a password' }));

    expect(await screen.findByText(/We’ve sent a link to ana@example.com/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('the ways to sign in', () => {
  it('are listed', async () => {
    signInWith({ password: true, google: true });
    await renderSection();

    const items = await screen.findAllByRole('listitem');

    expect(items.map(({ textContent }) => textContent)).toEqual(['Email and password', 'Google']);
  });

  it('say so when they cannot be loaded', async () => {
    server.use(http.get('*/api/v1/me/sign-in-methods', () => problem(500, 'INTERNAL')));
    await renderSection();

    expect(await screen.findByText(/Something went wrong/)).toBeInTheDocument();
  });
});
