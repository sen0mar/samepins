import express, { type Express, type RequestHandler } from 'express';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { contentSecurityPolicy, type OtherAddresses } from './csp';
import { errorAllowance } from './error-allowance';

export interface WebAppDeps extends OtherAddresses {
  /** The built browser files (`build/client`). */
  clientDir: string;
  /** React Router's request handler; reads the nonce from `res.locals.cspNonce`. */
  renderPage: RequestHandler;
}

/** A fresh nonce and the security headers on every response. */
function securityHeaders(others: OtherAddresses): RequestHandler {
  return (_req, res, next) => {
    const nonce = randomBytes(16).toString('base64');

    res.locals['cspNonce'] = nonce;
    res.setHeader('Content-Security-Policy', contentSecurityPolicy(nonce, others));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  };
}

/**
 * The web pod's Express app (Express as the SSR server, docs/tech-stack/overview.md): security
 * headers with a fresh CSP nonce per response, the built assets, then React Router.
 */
export function createWebApp({ clientDir, renderPage, ...others }: WebAppDeps): Express {
  const app = express();
  app.disable('x-powered-by');

  // Kubernetes' liveness and readiness probe: the process answers. The API's own state is the
  // API pods' probe, so a down API never restarts web.
  app.get('/health/live', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ status: 'ok' });
  });

  app.use(securityHeaders(others));
  if (others.errorsTo) app.use(errorAllowance());

  // Hashed file names never change: cache for a year. A missing one is a plain 404.
  app.use(
    '/assets',
    express.static(join(clientDir, 'assets'), {
      immutable: true,
      maxAge: '1y',
      fallthrough: false,
    }),
  );
  app.use(express.static(clientDir, { maxAge: '1h' }));

  app.use(renderPage);

  return app;
}
