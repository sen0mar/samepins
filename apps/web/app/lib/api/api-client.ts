import type { RouteContract } from '@samepins/shared';
import type { z } from 'zod';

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
export function createApiClient(options: ApiClientOptions): ApiClient {
  throw new Error(`not implemented: ${options.baseUrl}`);
}
