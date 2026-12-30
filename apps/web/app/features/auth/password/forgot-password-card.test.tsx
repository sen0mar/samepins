import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { server } from '~/test/msw';
import { problem } from '~/test/problem';
import { withProviders } from '~/test/providers';
import { ForgotPasswordCard } from './forgot-password-card';

vi.mock('~/lib/turnstile', () => ({
  useBotCheck: () => ({
    containerRef: { current: null },
    getToken: () => Promise.resolve('person'),
  }),
}));

const ASK = '*/api/auth/request-password-reset';

let sent: unknown[] = [];

beforeEach(() => {
  sent = [];
  server.use(
    http.post(ASK, async ({ request }) => {
      sent.push(await request.json());

      return HttpResponse.json({ status: 'ok' });
    }),
  );
});

const renderCard = async () =>
  render(
    await withProviders(<ForgotPasswordCard language="en" siteKey="key" signInPath="/sign-in" />),
  );

async function askFor(email: string) {
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.click(screen.getByRole('button', { name: 'Send the link' }));
}

describe('ForgotPasswordCard', () => {
  it('asks for a link, and says "if": the page doesn’t tell who has an account', async () => {
    const { container } = await renderCard();
    expect(await axe(container)).toHaveNoViolations();

    await askFor('ana@example.com');

    expect(await screen.findByText(/If an account exists for ana@example.com/)).toHaveTextContent(
      'It works once, for 60 minutes.',
    );
    expect(screen.getByRole('heading', { name: 'Check your email' })).toHaveFocus();
    expect(screen.getByText(/spam or junk folder/)).toBeInTheDocument();
    expect(sent).toEqual([{ email: 'ana@example.com', captchaToken: 'person' }]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('says what is wrong with the address without asking the API', async () => {
    await renderCard();

    await askFor('ana');

    expect(await screen.findByText(/Enter an email address/)).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('says so when it is too much for now', async () => {
    server.use(http.post(ASK, () => problem(429, 'TOO_MANY_ATTEMPTS')));
    await renderCard();

    await askFor('ana@example.com');

    expect(await screen.findByText(/Too many tries/)).toBeInTheDocument();
  });

  it('leads back to signing in', async () => {
    await renderCard();

    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      '/sign-in',
    );
  });
});
