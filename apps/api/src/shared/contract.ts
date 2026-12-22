import type { RouteContract } from '@samepins/shared';
import type { Request, RequestHandler, Router } from 'express';
import type { z } from 'zod';

type Parsed<Schema> = Schema extends z.ZodType ? z.infer<Schema> : undefined;

/** What a handler gets: the request parts, already validated by the contract. */
export interface ContractInput<Contract extends RouteContract> {
  params: Parsed<Contract['params']>;
  query: Parsed<Contract['query']>;
  body: Parsed<Contract['body']>;
  req: Request;
}

export interface ImplementedRoute {
  contract: RouteContract;
  handler: RequestHandler;
}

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
      req,
    } as ContractInput<Contract>;

    res.json(contract.response.parse(await handle(input)));
  };

  return { contract, handler };
}

export function mountRoutes(router: Router, routes: ImplementedRoute[]): void {
  for (const { contract, handler } of routes) {
    router[contract.method](contract.path, handler);
  }
}
