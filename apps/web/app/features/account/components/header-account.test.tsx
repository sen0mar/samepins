import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { rememberSignedIn } from '~/lib/session';
import { ME, problem } from '~/test/problem';
import { server } from '~/test/msw';
import { withProviders } from '~/test/providers';
import { HeaderAccount } from './header-account';

afterEach(() => {
  localStorage.clear();
});

const renderAccount = async () => render(await withProviders(<HeaderAccount />));

const signInLink = () => screen.findByRole('link', { name: 'Sign in' });

describe('HeaderAccount', () => {
  it('offers a visitor to sign in, without asking the API who they are', async () => {
    const { container } = await renderAccount();

    expect(await signInLink()).toHaveAttribute('href', '/sign-in');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows who is signed in, and signs them out', async () => {
    server.use(
      http.get('*/api/v1/me', () => HttpResponse.json(ME)),
      http.post('*/api/auth/sign-out', () => HttpResponse.json({ status: 'ok' })),
    );
    rememberSignedIn();
    const { container } = await renderAccount();
    expect(await screen.findByRole('link', { name: 'Ana' })).toHaveAttribute('href', '/account');
    expect(await axe(container)).toHaveNoViolations();

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await signInLink()).toBeInTheDocument();
  });

  it('stays signed in, and says so, when signing out fails', async () => {
    server.use(
      http.get('*/api/v1/me', () => HttpResponse.json(ME)),
      http.post('*/api/auth/sign-out', () => problem(500, 'INTERNAL')),
    );
    rememberSignedIn();
    await renderAccount();

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('alert')).not.toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled();
  });

  it('forgets the person when they sign out in another tab', async () => {
    let name = 'Ana';
    server.use(http.get('*/api/v1/me', () => HttpResponse.json({ ...ME, displayName: name })));
    rememberSignedIn();
    await renderAccount();
    expect(await screen.findByText('Ana')).toBeInTheDocument();

    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent('storage'));
    });
    expect(await signInLink()).toBeInTheDocument();
    name = 'Bob';
    act(rememberSignedIn);

    expect(await screen.findByText('Bob')).toBeInTheDocument();
  });

  it('offers to sign in again once the session has ended', async () => {
    server.use(http.get('*/api/v1/me', () => problem(401, 'UNAUTHENTICATED')));
    rememberSignedIn();
    await renderAccount();

    expect(await signInLink()).toBeInTheDocument();
  });
});
