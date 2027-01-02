import type { ApiContract } from '@samepins/shared';
import type { z } from 'zod';
import { ApiProblem } from './api-problem';
import type { AnswerCheck } from './check-answer';
import { readProblem } from './read-problem';

type Method = ApiContract['method'];

type PathOf<M extends Method> = Extract<ApiContract, { method: M }>['path'];

type ContractAt<M extends Method, Path> = Extract<ApiContract, { method: M; path: Path }>;

type Parsed<Schema> = Schema extends z.ZodType ? z.input<Schema> : never;

/** What a call sends: the contract's params, query and body, each only if the contract has it. */
type CallInput<Contract> = {
  [
    Key in 'params' | 'query' | 'body' as Contract extends Record<Key, z.ZodType> ? Key : never
  ]: Contract extends Record<Key, z.ZodType> ? Parsed<Contract[Key]> : never;
};

/** `api('get', '/api/v1/me')`: both together name a contract, which gives the types of the rest. */
export type ApiClient = <const M extends Method, const Path extends PathOf<M>>(
  method: M,
  path: Path,
  ...input: keyof CallInput<ContractAt<M, Path>> extends never
    ? []
    : [CallInput<ContractAt<M, Path>>]
) => Promise<z.output<ContractAt<M, Path>['response']>>;

export interface ApiClientOptions {
  /** `''` in the browser (same site, through CloudFront), the API's in-cluster URL on the server. */
  baseUrl: string;
  /** Without one the answer is trusted, to keep the browser fast. */
  checkAnswer?: AnswerCheck | undefined;
}

/**
 * The only way the web app calls the API (docs/frontend/architecture.md "Data loading"). It takes
 * the contracts' types only, never the contracts: they would bring Zod into every page. A failure
 * becomes an `ApiProblem`.
 */
export function createApiClient({ baseUrl, checkAnswer }: ApiClientOptions): ApiClient {
  const call = async (method: string, path: string, input: CallParts = {}): Promise<unknown> => {
    const response = await send(baseUrl + urlOf(path, input), method, input.body);

    if (!response.ok) throw await problemFrom(response);

    const answer: unknown = await response.json();

    return checkAnswer ? checkAnswer(method, path, answer) : answer;
  };

  return call as ApiClient;
}

interface CallParts {
  params?: object;
  query?: object;
  body?: unknown;
}

/** `/guides/:code` + `{ code: 'x' }` + query → `/guides/x?…`. */
function urlOf(path: string, { params = {}, query = {} }: CallParts) {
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
  const body: unknown = await response.json().catch(() => null);

  return new ApiProblem(response.status, readProblem(body));
}
