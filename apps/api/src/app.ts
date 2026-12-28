import { Scalar } from '@scalar/express-api-reference';
import express, { Router, type Express } from 'express';
import { healthRoutes, probeRouter, type HealthService } from './modules/health';
import { mountRoutes } from './shared/contract';
import { notFound, problemHandler, type ProblemHandlerDeps } from './shared/errors';
import { buildOpenApiDocument } from './shared/openapi';
import { requestLogger } from './shared/request-logger';

export interface AppDeps extends ProblemHandlerDeps {
  health: HealthService;
}

/**
 * The composition root (docs/backend/modules.md): builds both Express apps from their
 * dependencies, without listening, so tests drive them with Supertest.
 * `app` serves port 3000 (public, through Traefik); `opsApp` serves 9464 (probes, cluster only).
 */
export function createApp({ logger, health, reportError }: AppDeps): {
  app: Express;
  opsApp: Express;
} {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestLogger(logger));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const routes = Router();
  mountRoutes(routes, healthRoutes(health));
  app.use(routes);

  app.get('/api/docs/openapi.json', (_req, res) => {
    res.json(buildOpenApiDocument());
  });
  app.use('/api/docs', Scalar({ url: '/api/docs/openapi.json' }));

  app.use(notFound);
  app.use(problemHandler({ logger, reportError }));

  const opsApp = express();
  opsApp.disable('x-powered-by');
  opsApp.use(probeRouter(health));

  return { app, opsApp };
}
