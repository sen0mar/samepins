import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import {
  createRoutesStub,
  useLocation,
  type HeadersArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { browserQueryClient } from '~/lib/query-client';
import { guidePreview } from '~/test/guide-preview';
import { withI18n } from '~/test/i18n';
import { server } from '~/test/msw';
import { problem } from '~/test/problem';
import Guide, { clientLoader, ErrorBoundary, headers, loader } from './guide';

vi.mock('~/features/map', () => ({ WorldMap: () => null }));

const guide = guidePreview();
const API = '*/api/v1/public/guides/:code';
const PAGE = `/g/${guide.code}/${guide.slug}`;

beforeEach(() => {
  browserQueryClient.clear();
  server.use(http.get(API, () => HttpResponse.json(guide)));
});

function Page(props: Parameters<typeof Guide>[0]) {
  return (
    <>
      <p>at {useLocation().pathname}</p>
      <Guide {...props} />
    </>
  );
}

async function open(address: string) {
  const Stub = createRoutesStub([
    {
      path: '/:lang?/g/:code/:slug?',
      Component: Page as never,
      loader: (args: LoaderFunctionArgs) => clientLoader(args as never),
      ErrorBoundary: ErrorBoundary as never,
      HydrateFallback: () => null,
    },
  ]);

  render(await withI18n(<Stub initialEntries={[address]} />));
}

/** What the server does with an address, before it draws anything. */
const askServer = (slug: string | undefined, url = `https://samepins.test${PAGE}`) =>
  loader({ params: { code: guide.code, slug }, request: new Request(url) } as never);

describe('guide page', () => {
  it('shows the guide', async () => {
    await open(PAGE);

    expect(await screen.findByRole('heading', { level: 1, name: guide.title })).toBeVisible();
  });

  it('shows the other map too when a visitor comes from another page of ours', async () => {
    document.documentElement.dataset['mapStyle'] = 'https://tiles.example.test/liberty';
    const page = await clientLoader({
      params: { code: guide.code, slug: guide.slug },
      request: new Request(`https://samepins.test${PAGE}`),
    } as never);
    delete document.documentElement.dataset['mapStyle'];

    expect(page.mapStyleUrl).toBe('https://tiles.example.test/liberty');
  });

  it('moves to the right address when the readable part is wrong or missing', async () => {
    await open(`/fr/g/${guide.code}`);

    await waitFor(() => {
      expect(screen.getByText(`at /fr${PAGE}`)).toBeInTheDocument();
    });
  });

  it.each([
    [404, 'NOT_FOUND', 'Page not found'],
    [410, 'GUIDE_GONE', 'Guide no longer available'],
    [503, 'SERVICE_UNAVAILABLE', 'Something went wrong'],
  ] as const)('says so on a %i', async (status, code, title) => {
    server.use(http.get(API, () => problem(status, code)));

    await open(PAGE);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible();
  });
});

describe('what CloudFront keeps', () => {
  const kept = (headersOf: Partial<HeadersArgs>) =>
    new Headers(headers(headersOf as never)).get('Cache-Control');

  it('is the page, for an hour and longer when we are down', async () => {
    const { init } = await askServer(guide.slug);

    expect(kept({ loaderHeaders: new Headers(init?.headers) })).toBe(
      'max-age=0, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=259200',
    );
  });

  it('is the way from an old address to the right one, with what comes after ?', async () => {
    const answer = await askServer('old', `https://samepins.test/g/${guide.code}/old?ref=x`).catch(
      (error: unknown) => error as Response,
    );

    expect(answer).toBeInstanceOf(Response);
    expect((answer as Response).status).toBe(301);
    expect((answer as Response).headers.get('Location')).toBe(`${PAGE}?ref=x`);
    // Without max-age, a browser keeps a 301 for good.
    expect((answer as Response).headers.get('Cache-Control')).toBe(
      'max-age=0, s-maxage=3600, stale-if-error=259200',
    );
  });

  it('is a missing guide, for a minute', async () => {
    server.use(http.get(API, () => problem(404, 'NOT_FOUND')));

    await expect(askServer(guide.slug)).rejects.toMatchObject({
      init: { status: 404, headers: { 'Cache-Control': 'max-age=0, s-maxage=60' } },
    });
  });

  it('is never a page that failed', () => {
    expect(kept({ loaderHeaders: new Headers(), errorHeaders: undefined })).toBeNull();
  });
});
