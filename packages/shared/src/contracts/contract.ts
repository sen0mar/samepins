import type { z } from '../zod';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/**
 * Who may call a route (docs/backend/api.md "Conventions"): anyone, or a signed-in user. `optional`:
 * anyone, and the answer depends on who is signed in.
 */
export type RouteAuth = 'public' | 'user' | 'optional';

/**
 * One endpoint, declared once: the API implements it, the web calls it and the OpenAPI
 * document is generated from it (docs/backend/overview.md "API contract").
 */
export interface RouteContract {
  method: HttpMethod;
  /** Express-style path, e.g. `/api/v1/guides/:code`. */
  path: string;
  auth: RouteAuth;
  summary: string;
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
  response: z.ZodType;
}

/** Keeps the exact types of a contract while checking its shape. */
export function defineContract<const Contract extends RouteContract>(contract: Contract): Contract {
  return contract;
}
