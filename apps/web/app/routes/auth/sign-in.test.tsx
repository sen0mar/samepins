import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderToString } from 'react-dom/server';
import { createRoutesStub, useLocation } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { rememberSignedIn } from '~/lib/session';
import { server } from '~/test/msw';
import { ME } from '~/test/problem';
import { withProviders } from '~/test/providers';
import SignIn, { headers, meta } from './sign-in';

afterEach(() => {
  localStorage.clear();
});

const loaderData = { language: 'en', siteKey: 'key', i18n: {} };

const Where = () => <p>at {useLocation().pathname}</p>;

async function open(address: string) {
  const Stub = createRoutesStub([
    { path: '/sign-in', Component: SignIn, loader: () => loaderData, HydrateFallback: () => null },
    { path: '*', Component: Where },
  ]);

  render(await withProviders(<Stub initialEntries={[address]} />));
}

describe('sign-in page', () => {
  it('asks a visitor to sign in', async () => {
    await open('/sign-in');

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Sign in');
  });

  it.each([
    ['/sign-in?redirect=/library', 'at /library'],
    ['/sign-in?redirect=https://evil.example', 'at /'],
    ['/sign-in', 'at /'],
  ])('sends someone who is signed in from %s on: %s', async (address, expected) => {
    server.use(http.get('*/api/v1/me', () => HttpResponse.json(ME)));
    rememberSignedIn();

    await open(address);

    expect(await screen.findByText(expected)).toBeInTheDocument();
  });

  it('has no form until its code runs: a plain one would put the password in the address', async () => {
    const Stub = createRoutesStub([{ path: '/sign-in', Component: SignIn }]);
    const page = (
      <Stub initialEntries={['/sign-in']} hydrationData={{ loaderData: { '0': loaderData } }} />
    );

    const html = renderToString(await withProviders(page));

    expect(html).toContain('</h1>');
    expect(html).not.toMatch(/<form|<input|style=/);
  });

  it('is never stored by a cache nor listed by a search engine', () => {
    const tags = meta({
      loaderData: { i18n: { auth: { title: 'Sign in' } } },
    } as unknown as Parameters<typeof meta>[0]);

    expect(headers()['Cache-Control']).toBe('private, no-store');
    expect(tags).toContainEqual({ name: 'robots', content: 'noindex' });
  });
});
