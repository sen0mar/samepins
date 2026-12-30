import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

/**
 * The token of an emailed link, `#token=…`. It leaves the address bar at once, so it doesn't stay
 * in the history or in a copied address (docs/frontend/platform.md "Security in the browser"). The
 * page keeps it in memory until the visitor leaves.
 */
export function useResetToken(): string | null {
  const fromAddress = tokenIn(useLocation().hash);
  const [token, setToken] = useState(fromAddress);
  // Another link opened in this tab. "Skip to content" changes the hash too, but brings no token.
  if (fromAddress && fromAddress !== token) setToken(fromAddress);

  useEffect(() => {
    hideToken();
    // Another link, or the same one again, opened in this tab: the page doesn't load anew.
    window.addEventListener('hashchange', hideToken);

    return () => {
      window.removeEventListener('hashchange', hideToken);
    };
  }, []);

  return token;
}

const tokenIn = (hash: string) => new URLSearchParams(hash.slice(1)).get('token');

function hideToken(): void {
  const { pathname, search, hash } = window.location;
  if (!tokenIn(hash)) return;

  window.history.replaceState(window.history.state, '', pathname + search);
}
