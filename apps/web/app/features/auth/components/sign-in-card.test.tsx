import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ME, problem } from '~/test/problem';
import { server } from '~/test/msw';
import { withProviders } from '~/test/providers';
import { SignInCard } from './sign-in-card';

vi.mock('~/lib/turnstile', () => ({
  useBotCheck: () => ({
    containerRef: { current: null },
    getToken: () => Promise.resolve('person'),
  }),
}));

const PASSWORD = 'four quiet blue lamps';
const TERMS_ID = '0198c0de-0000-7000-8000-00000000000a';

/** What the page sent, in order: `[path, body]`. */
let sent: [string, unknown][] = [];

const answer = (path: string, response: () => Response) =>
  http.post(`*${path}`, async ({ request }) => {
    sent.push([path, await request.json().catch(() => null)]);

    return response();
  });

const ok = () => HttpResponse.json<JsonBodyType>({ status: 'ok' });

const SIGN_IN = '/api/auth/sign-in/email';
const SIGN_UP = '/api/auth/sign-up/email';
const CONSENT = '/api/v1/auth/signup-consent';
const VERIFY = '/api/auth/email-otp/verify-email';
const SEND_CODE = '/api/auth/email-otp/send-verification-otp';

beforeEach(() => {
  sent = [];
  server.use(
    ...[SIGN_IN, SIGN_UP, CONSENT, VERIFY, SEND_CODE].map((path) => answer(path, ok)),
    http.get('*/api/v1/me', () => HttpResponse.json(ME)),
    http.get('*/api/v1/public/legal/terms', () =>
      HttpResponse.json({
        id: TERMS_ID,
        kind: 'terms',
        version: 1,
        locale: 'en',
        body: 'Words.',
        publishedAt: '2026-12-30T00:00:00.000Z',
      }),
    ),
  );
});

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});

const isSignedIn = () => localStorage.getItem('signed-in') === '1';
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

async function renderCard() {
  return render(
    await withProviders(<SignInCard language="en" siteKey="key" forgotPath="/sign-in?forgot=1" />),
  );
}

async function trySignIn() {
  await userEvent.type(screen.getByLabelText('Email'), 'ana@example.com');
  await userEvent.type(screen.getByLabelText('Password'), PASSWORD);
  await press('Sign in');
}

async function fillNewAccount(password = PASSWORD, repeated = password) {
  await userEvent.click(screen.getByRole('tab', { name: 'Create account' }));
  await userEvent.type(screen.getByLabelText('Name'), 'Ana');
  await userEvent.type(screen.getByLabelText('Email'), 'ana@example.com');
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.type(screen.getByLabelText('Confirm password'), repeated);
}

async function tryCreateAccount(password?: string, repeated?: string) {
  await fillNewAccount(password, repeated);
  await userEvent.click(screen.getByRole('checkbox'));
  await vi.waitFor(() => {
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
  });
  await press('Create account');
}

describe('signing in', () => {
  it('sends the email, the password and the bot check, and is then signed in', async () => {
    await renderCard();

    await trySignIn();

    await vi.waitFor(() => {
      expect(isSignedIn()).toBe(true);
    });
    expect(sent).toEqual([
      [SIGN_IN, { email: 'ana@example.com', password: PASSWORD, captchaToken: 'person' }],
    ]);
  });

  it('gives one message for a wrong email or password', async () => {
    server.use(answer(SIGN_IN, () => problem(401, 'INVALID_CREDENTIALS')));
    await renderCard();

    await trySignIn();

    expect(await screen.findByText(/email or password/i)).toBeInTheDocument();
    expect(isSignedIn()).toBe(false);
  });

  it('says what is missing without asking the API', async () => {
    await renderCard();

    await press('Sign in');

    expect(await screen.findByText(/Enter an email address/)).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInvalid();
    expect(sent).toEqual([]);
  });

  it('asks for the emailed code if the address was never confirmed', async () => {
    server.use(answer(SIGN_IN, () => problem(403, 'EMAIL_NOT_VERIFIED')));
    await renderCard();

    await trySignIn();
    await userEvent.type(await screen.findByLabelText('6-digit code'), '482913');
    await press('Confirm');

    await vi.waitFor(() => {
      expect(isSignedIn()).toBe(true);
    });
    expect(sent.at(-1)).toEqual([
      VERIFY,
      { email: 'ana@example.com', password: PASSWORD, code: '482913' },
    ]);
  });

  it('finishes an account that lacks its profile', async () => {
    let isComplete = false;
    server.use(
      http.get('*/api/v1/me', () =>
        isComplete ? HttpResponse.json(ME) : problem(409, 'PROFILE_INCOMPLETE'),
      ),
      answer(CONSENT, () => {
        isComplete = true;

        return ok();
      }),
    );
    await renderCard();

    await trySignIn();
    await userEvent.click(await screen.findByRole('checkbox'));
    await vi.waitFor(() => press('Continue'));

    await vi.waitFor(() => {
      expect(isSignedIn()).toBe(true);
    });
  });

  it('shows the password when asked, and lets password managers fill it', async () => {
    await renderCard();
    const password = screen.getByLabelText('Password');

    expect(password).toHaveAttribute('autocomplete', 'current-password');
    expect(password).toHaveAttribute('type', 'password');
    await press('Show password');

    expect(password).toHaveAttribute('type', 'text');
  });
});

describe('creating an account', () => {
  it('needs the consent first, and tells the API as soon as the box is ticked', async () => {
    await renderCard();
    await fillNewAccount();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();

    await userEvent.click(screen.getByRole('checkbox'));

    await vi.waitFor(() => {
      expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
    });
    expect(sent).toEqual([[CONSENT, { termsTextId: TERMS_ID, ageConfirmed: true, locale: 'en' }]]);
  });

  it('leaves the box empty if the API could not be told', async () => {
    server.use(answer(CONSENT, () => problem(503, 'SERVICE_UNAVAILABLE')));
    await renderCard();
    await fillNewAccount();

    await userEvent.click(screen.getByRole('checkbox'));

    expect(await screen.findByText(/isn’t available right now/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('then asks for the emailed code', async () => {
    await renderCard();

    await tryCreateAccount();

    const code = await screen.findByLabelText('6-digit code');
    expect(code).toHaveFocus();
    expect(screen.getByText(/ana@example.com/)).toBeInTheDocument();
    expect(sent.at(-1)).toEqual([
      SIGN_UP,
      { name: 'Ana', email: 'ana@example.com', password: PASSWORD, captchaToken: 'person' },
    ]);
  });

  it('says where to look if the email with the code seems missing', async () => {
    await renderCard();

    await tryCreateAccount();

    expect(await screen.findByText(/spam or junk folder/)).toBeInTheDocument();
  });

  it('refuses two different passwords, until either of them is corrected', async () => {
    await renderCard();

    await tryCreateAccount(PASSWORD, `${PASSWORD}!`);

    const confirmation = screen.getByLabelText('Confirm password');
    await vi.waitFor(() => {
      expect(confirmation).toBeInvalid();
    });
    expect(confirmation).toHaveAccessibleDescription(/not the same/);
    expect(sent.map(([path]) => path)).not.toContain(SIGN_UP);

    await userEvent.type(screen.getByLabelText('Password'), '!');
    await vi.waitFor(() => {
      expect(confirmation).toBeValid();
    });
  });

  it('says that the passwords differ along with any other mistake', async () => {
    await renderCard();

    await tryCreateAccount('short', 'shirt');

    await vi.waitFor(() => {
      expect(screen.getByLabelText('Password')).toBeInvalid();
    });
    expect(screen.getByLabelText('Confirm password')).toBeInvalid();
  });

  it('shows both passwords with one button, and lets password managers fill both', async () => {
    await renderCard();
    await fillNewAccount();

    await press('Show password');

    for (const label of ['Password', 'Confirm password']) {
      expect(screen.getByLabelText(label)).toHaveAttribute('type', 'text');
      expect(screen.getByLabelText(label)).toHaveAttribute('autocomplete', 'new-password');
    }
  });

  it('shows a leaked password as an error of that field, and keeps what was typed', async () => {
    server.use(answer(SIGN_UP, () => problem(422, 'PASSWORD_COMPROMISED')));
    await renderCard();

    await tryCreateAccount('password1234');

    await vi.waitFor(() => {
      expect(screen.getByLabelText('Password')).toBeInvalid();
    });
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(/leak/);
    expect(screen.getByLabelText('Password')).toHaveValue('password1234');
  });

  it('counts the characters while the password is typed', async () => {
    await renderCard();

    await fillNewAccount('short');
    expect(screen.getByText('5 of 12 characters.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Password'), ' but longer');

    expect(screen.getByText('Long enough.')).toBeInTheDocument();
  });
});

describe('the emailed code', () => {
  it('says that a code is wrong, and empties the boxes for the next try', async () => {
    server.use(answer(VERIFY, () => problem(400, 'INVALID_CODE')));
    await renderCard();
    await tryCreateAccount();

    await userEvent.type(await screen.findByLabelText('6-digit code'), '000000');
    await press('Confirm');

    await vi.waitFor(() => {
      expect(screen.getByLabelText('6-digit code')).toBeInvalid();
    });
    expect(screen.getByLabelText('6-digit code')).toHaveValue('');
    expect(isSignedIn()).toBe(false);
  });

  it('can be sent again after a minute', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderCard();
    await tryCreateAccount();
    expect(await screen.findByRole('button', { name: /New code in/ })).toBeDisabled();

    for (let second = 0; second < 60; second += 1) {
      await act(() => vi.advanceTimersByTimeAsync(1000));
    }
    await press('Send a new code');

    expect(await screen.findByText(/We’ve sent a new code/)).toBeInTheDocument();
    expect(sent.at(-1)).toEqual([SEND_CODE, { email: 'ana@example.com', captchaToken: 'person' }]);
  });
});

it('has no accessibility violations on any step', async () => {
  const { container } = await renderCard();
  expect(await axe(container)).toHaveNoViolations();

  await fillNewAccount('short');
  expect(await axe(container)).toHaveNoViolations();

  await userEvent.type(screen.getByLabelText('Password'), ' but longer');
  await userEvent.type(screen.getByLabelText('Confirm password'), ' but longer');
  await userEvent.click(screen.getByRole('checkbox'));
  await vi.waitFor(() => press('Create account'));
  await screen.findByLabelText('6-digit code');
  expect(await axe(container)).toHaveNoViolations();
});
