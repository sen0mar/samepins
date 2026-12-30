import { useEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * The token of an emailed link, `#token=…`. It leaves the address bar at once, so it doesn't stay
 * in the history or in a copied address (docs/frontend/platform.md "Security in the browser"). The
 * router keeps it in memory until the visitor leaves the page.
 */
export function useResetToken(): string | null {
  const { hash } = useLocation();

  useEffect(() => {
    clearHash();
    // Another link, or the same one again, opened in this tab: the page doesn't load anew.
    window.addEventListener('hashchange', clearHash);

    return () => {
      window.removeEventListener('hashchange', clearHash);
    };
  }, []);

  return new URLSearchParams(hash.slice(1)).get('token');
}

function clearHash(): void {
  const { pathname, search } = window.location;

  window.history.replaceState(window.history.state, '', pathname + search);
}
