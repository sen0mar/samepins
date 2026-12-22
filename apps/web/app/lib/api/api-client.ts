import { problemSchema, type RouteContract } from '@samepins/shared';
import type { z } from 'zod';
import { ApiProblem } from './api-problem';

type Parsed<Schema> = Schema extends z.ZodType ? z.input<Schema> : never;

/** What a call sends: the contract's params, query and body, each only if the contract has it. */
type CallInput<Contract extends RouteContract> = {
  [Key in 'params' | 'query' | 'body' as Contract[Key] extends z.ZodType ? Key : never]: Parsed<
    Contract[Key]
  >;
};

export type ApiClient = <Contract extends RouteContract>(
  contract: Contract,
  ...input: keyof CallInput<Contract> extends never ? [] : [CallInput<Contract>]
) => Promise<z.output<Contract['response']>>;

export interface ApiClientOptions {
  /** `''` in the browser (same site, through CloudFront), the API's in-cluster URL on the server. */
  baseUrl: string;
  /** Check responses against the contract (dev and tests only, to keep the browser fast). */
  validateResponses: boolean;
}

/**
 * The only way the web app calls the API (docs/frontend/architecture.md "Data loading"): the
 * contract gives the method, path and types; a failure becomes an `ApiProblem`.
 */
export function createApiClient({ baseUrl, validateResponses }: ApiClientOptions): ApiClient {
  return async <Contract extends RouteContract>(
    contract: Contract,
    input?: CallInput<Contract>,
  ) => {
    const parts = (input ?? {}) as { params?: object; query?: object; body?: unknown };
    const response = await send(baseUrl + urlOf(contract.path, parts), contract.method, parts.body);

    if (!response.ok) throw await problemFrom(response);

    const body: unknown = await response.json();

    return (validateResponses ? contract.response.parse(body) : body) as z.output<
      Contract['response']
    >;
  };
}

/** `/guides/:code` + `{ code: 'x' }` + query → `/guides/x?…`. */
function urlOf(path: string, { params = {}, query = {} }: { params?: object; query?: object }) {
  const filled = path.replace(/:(\w+)/g, (_, name: string) =>
    encodeURIComponent(String((params as Record<string, unknown>)[name])),
  );
  const search = new URLSearchParams(
    Object.entries(query).map(([key, value]) => [key, String(value)]),
  ).toString();

  return search ? `${filled}?${search}` : filled;
}

async function send(url: string, method: string, body: unknown): Promise<Response> {
  try {
    return await fetch(url, {
      method: method.toUpperCase(),
      headers: { Accept: 'application/json' },
      ...(body === undefined
        ? {}
        : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    });
  } catch {
    throw new ApiProblem(0);
  }
}

/** A problem+json body becomes the ApiProblem's details; any other body keeps just the status. */
async function problemFrom(response: Response): Promise<ApiProblem> {
  const parsed = problemSchema.safeParse(await response.json().catch(() => null));

  return new ApiProblem(response.status, parsed.success ? parsed.data : undefined);
}
