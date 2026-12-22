import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createRoutesStub, type LoaderFunctionArgs } from 'react-router';
import { describe, expect, it } from 'vitest';
import { withI18n } from '~/test/i18n';
import { server } from '~/test/msw';
import Home, { clientLoader, headers, meta } from './home';

const health = '*/api/health';

async function renderHome() {
  const Stub = createRoutesStub([
    {
      path: '/',
      Component: Home,
      // The stub calls it like a plain loader; this page's clientLoader never uses serverLoader.
      loader: (args: LoaderFunctionArgs) =>
        clientLoader(args as Parameters<typeof clientLoader>[0]),
      HydrateFallback: () => null,
    },
  ]);

  render(await withI18n(<Stub />));
}

describe('home page (in the browser)', () => {
  it('shows the API status from /api/health', async () => {
    server.use(http.get(health, () => HttpResponse.json({ status: 'ok' })));

    await renderHome();

    expect(await screen.findByRole('status')).toHaveTextContent('The API is up');
  });

  it('asks the API again on "Check again"', async () => {
    server.use(http.get(health, () => HttpResponse.json({ status: 'ok' })));
    await renderHome();
    await screen.findByText('The API is up');

    server.use(http.get(health, () => HttpResponse.json({}, { status: 503 })));
    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));

    expect(await screen.findByText('The API can’t be reached')).toBeInTheDocument();
  });

  it('is cached by CloudFront like every public page', () => {
    expect(headers()['Cache-Control']).toBe(
      's-maxage=300, stale-while-revalidate=600, stale-if-error=86400',
    );
  });

  it('describes the page with the tagline in its language', () => {
    const root = { id: 'root', loaderData: { i18n: { common: { tagline: 'Viajes reales' } } } };
    const tags = meta({ matches: [root] } as unknown as Parameters<typeof meta>[0]);

    expect(tags).toContainEqual({ name: 'description', content: 'Viajes reales' });
  });
});
