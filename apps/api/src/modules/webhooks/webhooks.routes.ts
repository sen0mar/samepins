import express, { Router } from 'express';
import { AppError } from '../../shared/errors';
import type { WebhooksService } from './webhooks.service';

const MODES = ['test', 'live'] as const;

/**
 * `POST /api/webhooks/stripe/{test,live}`. Mounted before the rules for our own pages: Stripe sends
 * no `Origin`, its signature proves who it is, and that needs the body as it arrived.
 */
export function webhooksRouter(webhooks: WebhooksService): Router {
  const router = Router();
  const asItArrived = express.raw({ type: 'application/json', limit: '1mb' });

  for (const mode of MODES) {
    router.post(`/api/webhooks/stripe/${mode}`, asItArrived, async (req, res) => {
      const body: unknown = req.body;
      if (!Buffer.isBuffer(body)) throw new AppError(400, 'VALIDATION_FAILED', 'Send an event');

      await webhooks.receive({ mode, body, signature: req.get('stripe-signature') ?? '' });

      res.json({ received: true });
    });
  }

  return router;
}
