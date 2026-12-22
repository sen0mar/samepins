import { describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from './openapi';

describe('the committed OpenAPI document (apps/api/openapi.json)', () => {
  it('matches the route contracts: run `pnpm --filter @samepins/api test -u` to update it', async () => {
    const json = `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`;

    await expect(json).toMatchFileSnapshot('../../openapi.json');
  });
});
