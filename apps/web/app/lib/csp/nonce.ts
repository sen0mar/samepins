import { createContext, use } from 'react';
import { createContext as createRouterContext } from 'react-router';

/**
 * The response's CSP nonce, from the Express server to React Router's load context.
 * `''` = no nonce (`pnpm dev`, which sends no CSP).
 */
export const nonceRouterContext = createRouterContext<string>('');

/** The same nonce for our own inline scripts (server render only; undefined in the browser). */
export const NonceContext = createContext<string | undefined>(undefined);

export function useNonce(): string | undefined {
  return use(NonceContext);
}
