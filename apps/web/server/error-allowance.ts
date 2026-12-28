import { createLimit } from '@samepins/error-tracking/server';
import { Router } from 'express';
import { z } from 'zod';
import { ERROR_ALLOWANCE_PATH } from '~/lib/error-tracking/error-allowance';

// With the most the servers may send (packages/error-tracking): about the free plan's 5,000 a month.
const MOST_A_DAY = 30;

// Some browsers ask and then send nothing, because they block Sentry. Sentry groups the others.
const MOST_OF_ONE = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const errorName = z.string().regex(/^[\da-f]{64}$/);

/**
 * Tells a browser if its error may still go to Sentry. A page counts its own errors, but not those
 * of other visitors: one broken page that everybody opens would use up the month's free events.
 */
export function errorAllowance(): Router {
  const mayPass = createLimit({ most: MOST_A_DAY, mostOfOne: MOST_OF_ONE, everyMs: DAY_MS });
  const router = Router();

  router.get(`${ERROR_ALLOWANCE_PATH}:name`, (req, res, next) => {
    const name = errorName.safeParse(req.params.name);
    if (!name.success) {
      next();
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({ maySend: mayPass(name.data) });
  });

  return router;
}
