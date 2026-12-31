import type { Me, RouteContract } from '@samepins/shared';
import type { Request, RequestHandler, Response, Router } from 'express';
import type { z } from 'zod';
import { AppError } from './errors';

type Parsed<Schema> = Schema extends z.ZodType ? z.infer<Schema> : undefined;

type UserOf<Auth> = Auth extends 'user' ? Me : Auth extends 'optional' ? Me | undefined : undefined;

/** Set by the guards, before a handler runs. */
interface Locals {
  user?: Me;
  refusal?: AppError;
}

/** What a handler gets: the request parts, already validated by the contract. */
export interface ContractInput<Contract extends RouteContract> {
  params: Parsed<Contract['params']>;
  query: Parsed<Contract['query']>;
  body: Parsed<Contract['body']>;
  /** Who is signed in: always someone with `auth: 'user'`, maybe nobody with `auth: 'optional'`. */
  user: UserOf<Contract['auth']>;
  /** With `auth: 'optional'`, why nobody is signed in. */
  refusal: AppError | undefined;
  req: Request;
  /** For cookies only: the answer is what the handler returns. */
  res: Response;
}

export interface ImplementedRoute {
  contract: RouteContract;
  handler: RequestHandler;
}

/** Says who is signed in, or throws the 401, 403 or 409 that explains why nobody is. */
export type Authenticate = (req: Request, res: Response) => Promise<Me>;

/**
 * Binds a handler to its contract: inputs are parsed before it runs (a ZodError becomes a 400
 * problem) and its output is parsed by the response schema, which strips unknown keys
 * (docs/backend/overview.md "Response filtering").
 */
export function implement<Contract extends RouteContract>(
  contract: Contract,
  handle: (input: ContractInput<Contract>) => Promise<z.input<Contract['response']>>,
): ImplementedRoute {
  const handler: RequestHandler = async (req, res) => {
    const input = {
      params: contract.params?.parse(req.params),
      query: contract.query?.parse(req.query),
      body: contract.body?.parse(req.body),
      user: (res.locals as Locals).user,
      refusal: (res.locals as Locals).refusal,
      req,
      res,
    } as ContractInput<Contract>;

    res.json(contract.response.parse(await handle(input)));
  };

  return { contract, handler };
}

/** Mounts each route; `authenticate` guards it as its contract's `auth` says. */
export function mountRoutes(
  router: Router,
  routes: ImplementedRoute[],
  authenticate: Authenticate,
): void {
  const requireUser: RequestHandler = async (req, res, next) => {
    (res.locals as Locals).user = await authenticate(req, res);
    next();
  };

  const lookForUser: RequestHandler = async (req, res, next) => {
    const locals = res.locals as Locals;

    try {
      locals.user = await authenticate(req, res);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      locals.refusal = error;
    }

    next();
  };

  const guards = { public: [], user: [requireUser], optional: [lookForUser] };

  for (const { contract, handler } of routes) {
    router[contract.method](contract.path, ...guards[contract.auth], handler);
  }
}
