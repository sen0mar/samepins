import { getHealth } from '@samepins/shared';
import { Router } from 'express';
import { implement, type ImplementedRoute } from '../../shared/contract';
import { AppError } from '../../shared/errors';
import type { HealthService } from './health.service';

/** Public `/api/health`: uptime checks through CloudFront. */
export function healthRoutes(health: HealthService): ImplementedRoute[] {
  return [
    implement(getHealth, async () => {
      if (!(await health.isDatabaseUp())) {
        throw new AppError(503, 'SERVICE_UNAVAILABLE', 'The database is unreachable');
      }

      return { status: 'ok' as const };
    }),
  ];
}

/** Kubernetes probes on the cluster-only ops port: never public. */
export function probeRouter(health: HealthService): Router {
  const router = Router();

  router.get('/health/live', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/health/ready', async (_req, res) => {
    const ready = await health.isReady();

    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
  });

  return router;
}
