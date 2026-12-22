import type { Express, RequestHandler } from 'express';

export interface WebAppDeps {
  /** The built browser files (`build/client`). */
  clientDir: string;
  /** React Router's request handler; reads the nonce from `res.locals.cspNonce`. */
  renderPage: RequestHandler;
}

/**
 * The web pod's Express app (Express as the SSR server, docs/tech-stack/overview.md): security
 * headers with a fresh CSP nonce per response, the built assets, then React Router.
 */
export function createWebApp({ clientDir, renderPage }: WebAppDeps): Express {
  throw new Error(`not implemented: ${clientDir} ${String(renderPage.length)}`);
}
