import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { clientIpOf } from '../../shared/client-ip';

/** The answer of a route that only does something. */
export const DONE = { status: 'ok' } as const;

/** Who is asking. */
export interface Caller {
  ip: string;
  headers: Headers;
}

export const callerOf = (req: Request): Caller => ({
  ip: clientIpOf(req),
  headers: fromNodeHeaders(req.headers),
});

/** Passes on the cookies the library made. */
export function sendCookies(cookies: Headers, res: Response): void {
  for (const cookie of cookies.getSetCookie()) res.append('Set-Cookie', cookie);
}
