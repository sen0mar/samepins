import { allContracts, problemSchema, type RouteContract } from '@samepins/shared';
import { createDocument, type ZodOpenApiPathsObject } from 'zod-openapi';

/**
 * The OpenAPI 3.1 document, generated from the route contracts. It is committed as
 * apps/api/openapi.json (a test fails when it is out of date) and served at /api/docs.
 */
export function buildOpenApiDocument() {
  const paths: ZodOpenApiPathsObject = {};

  for (const contract of allContracts) {
    const path = toOpenApiPath(contract.path);
    paths[path] = { ...paths[path], [contract.method]: operation(contract) };
  }

  return createDocument({
    openapi: '3.1.0',
    info: { title: 'Samepins API', version: '1' },
    paths,
  });
}

function operation(contract: RouteContract) {
  return {
    summary: contract.summary,
    requestParams: {
      ...(contract.params && { path: contract.params }),
      ...(contract.query && { query: contract.query }),
    },
    ...(contract.body && {
      requestBody: { content: { 'application/json': { schema: contract.body } } },
    }),
    responses: {
      '200': { description: 'OK', content: { 'application/json': { schema: contract.response } } },
      default: {
        description: 'Error',
        content: { 'application/problem+json': { schema: problemSchema } },
      },
    },
  };
}

/** `/guides/:code` → `/guides/{code}` */
function toOpenApiPath(path: string): string {
  return path.replace(/:(\w+)/g, '{$1}');
}
