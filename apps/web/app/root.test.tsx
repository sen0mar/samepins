import { render, screen } from '@testing-library/react';
import { createRoutesStub, data, type LoaderFunctionArgs } from 'react-router';
import { describe, expect, it } from 'vitest';
import App, { ErrorBoundary, links, loader } from './root';

type RootArgs = Parameters<typeof loader>[0];

const rootLoader = (args: LoaderFunctionArgs) => loader(args);

function renderRoot(childLoader: () => unknown, path = '/') {
  const Stub = createRoutesStub([
    {
      id: 'root',
      path: '/:lang?',
      Component: App as never,
      ErrorBoundary: ErrorBoundary as never,
      loader: rootLoader,
      HydrateFallback: () => null,
      children: [{ index: true, loader: childLoader, Component: () => <p>page content</p> }],
    },
  ]);

  render(<Stub initialEntries={[path]} />);
}

describe('root route', () => {
  it('loads the language and the namespaces every page uses', async () => {
    const result = await loader({ params: { lang: 'fr' } } as unknown as RootArgs);

    expect(result.language).toBe('fr');
    expect(Object.keys(result.i18n).sort()).toEqual(['common', 'errors']);
  });

  it('falls back to English without a prefix', async () => {
    const result = await loader({ params: {} } as unknown as RootArgs);

    expect(result.language).toBe('en');
  });

  it('links the favicon, the preloaded font and the stylesheet', () => {
    expect(links()).toMatchObject([{ rel: 'icon' }, { rel: 'preload' }, { rel: 'stylesheet' }]);
  });

  it('renders the page inside the providers', async () => {
    renderRoot(() => null);

    expect(await screen.findByText('page content')).toBeInTheDocument();
  });

  it('shows a translated not-found page for a 404', async () => {
    renderRoot(() => {
      throw data('Not found', { status: 404 });
    }, '/es');

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('page content')).not.toBeInTheDocument();
  });
});
