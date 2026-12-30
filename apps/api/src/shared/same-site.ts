import type { Request, RequestHandler } from 'express';
import { AppError } from './errors';

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses a request that changes something unless our own pages sent it, so another site can't
 * act in a visitor's name (docs/backend/auth.md "CSRF"). JSON only: a form on any site can post
 * the other kinds without asking.
 */
export function onlyFromOurSite(siteUrl: string): RequestHandler {
  const { origin: ourOrigin } = new URL(siteUrl);

  return (req, _res, next) => {
    if (READS.has(req.method)) {
      next();
      return;
    }

    if (!isFrom(ourOrigin, req)) {
      throw new AppError(403, 'WRONG_ORIGIN', 'Send this request from our own site');
    }

    if (hasBody(req) && !req.is('application/json')) {
      throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the body as application/json');
    }

    next();
  };
}

/** Browsers always say one or the other, and a page can't change either. */
function isFrom(ourOrigin: string, req: Request): boolean {
  const { origin } = req.headers;

  return origin ? origin === ourOrigin : req.headers['sec-fetch-site'] === 'same-origin';
}

function hasBody(req: Request): boolean {
  const { 'content-length': length, 'transfer-encoding': encoding } = req.headers;

  return encoding !== undefined || (length !== undefined && length !== '0');
}
