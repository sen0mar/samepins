import { createContext, use } from 'react';
import { createContext as createRouterContext } from 'react-router';

/** The response's CSP nonce, from the Express server to React Router's load context. */
export const nonceRouterContext = createRouterContext<string | undefined>(undefined);

/** The same nonce for our own inline scripts (server render only; undefined in the browser). */
export const NonceContext = createContext<string | undefined>(undefined);

export function useNonce(): string | undefined {
  return use(NonceContext);
}
