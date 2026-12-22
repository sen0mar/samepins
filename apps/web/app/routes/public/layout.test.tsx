import { render, screen } from '@testing-library/react';
import { createRoutesStub, isRouteErrorResponse, useRouteError } from 'react-router';
import { describe, expect, it } from 'vitest';
import { withI18n } from '~/test/i18n';
import PublicLayout, { loader } from './layout';

function Status() {
  const error = useRouteError();

  return <p>{isRouteErrorResponse(error) ? `status ${String(error.status)}` : 'other error'}</p>;
}

async function renderAt(path: string) {
  const Stub = createRoutesStub([
    {
      path: '/:lang?',
      Component: PublicLayout,
      loader,
      ErrorBoundary: Status,
      children: [{ index: true, Component: () => <p>page content</p> }],
    },
  ]);

  render(await withI18n(<Stub initialEntries={[path]} />));
}

describe('public layout', () => {
  it.each(['/', '/es', '/it', '/fr'])('renders the header and the page at %s', async (path) => {
    await renderAt(path);

    expect(await screen.findByText('page content')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it.each(['/de', '/en'])('answers 404 for the unknown prefix %s', async (path) => {
    await renderAt(path);

    expect(await screen.findByText('status 404')).toBeInTheDocument();
  });
});
