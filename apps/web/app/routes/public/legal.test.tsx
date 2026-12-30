import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import {
  createRoutesStub,
  isRouteErrorResponse,
  useRouteError,
  type LoaderFunctionArgs,
} from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { browserQueryClient } from '~/lib/query-client';
import { server } from '~/test/msw';
import { problem } from '~/test/problem';
import { withI18n } from '~/test/i18n';
import Legal, { clientLoader, headers } from './legal';

beforeEach(() => {
  browserQueryClient.clear();
});

function Status() {
  const error = useRouteError();

  return <p>{isRouteErrorResponse(error) ? `status ${String(error.status)}` : 'other error'}</p>;
}

async function open(address: string) {
  const Stub = createRoutesStub([
    {
      path: '/:lang?/legal/:kind',
      Component: Legal,
      loader: (args: LoaderFunctionArgs) =>
        clientLoader(args as unknown as Parameters<typeof clientLoader>[0]),
      ErrorBoundary: Status,
      HydrateFallback: () => null,
    },
  ]);

  render(await withI18n(<Stub initialEntries={[address]} />));
}

describe('legal page', () => {
  it("shows the current text in the page's language", async () => {
    server.use(
      http.get('*/api/v1/public/legal/privacy', ({ request }) => {
        const locale = new URL(request.url).searchParams.get('locale');

        return HttpResponse.json({
          id: '0198c0de-0000-7000-8000-00000000000a',
          kind: 'privacy',
          version: 1,
          locale,
          body: `Words in ${String(locale)}.`,
          publishedAt: '2026-12-30T00:00:00.000Z',
        });
      }),
    );

    await open('/fr/legal/privacy');

    expect(await screen.findByText('Words in fr.')).toBeInTheDocument();
  });

  it('is a 404 for a text that is not published yet', async () => {
    server.use(http.get('*/api/v1/public/legal/terms', () => problem(404, 'NOT_FOUND')));

    await open('/legal/terms');

    expect(await screen.findByText('status 404')).toBeInTheDocument();
  });

  it.each(['cookies', 'seller_agreement'])('has no page for %s', async (kind) => {
    await open(`/legal/${kind}`);

    expect(await screen.findByText('status 404')).toBeInTheDocument();
  });

  it('is kept by CloudFront for a day', () => {
    expect(headers()['Cache-Control']).toBe('s-maxage=86400');
  });
});
