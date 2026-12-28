import { testServer } from '@samepins/test-utils';
import { describe, expect, it } from 'vitest';
import { bootstrapDatabase } from './bootstrap';

describe('bootstrapDatabase', () => {
  it('can run several times at once on one server, for the same or another database', async () => {
    const server = testServer();
    const { password } = server;
    const one = `test_at_once_${String(Date.now())}`;
    const other = `${one}_other`;
    const bootstrap = (database: string) =>
      bootstrapDatabase({
        superuserUrl: server.superuserUrl,
        database,
        passwords: { owner: password, app: password, backup: password },
      });

    const results = await Promise.allSettled([one, one, other, other].map(bootstrap));
    const failures = results.filter(({ status }) => status === 'rejected');

    expect(failures).toEqual([]);
    await server.dropDatabase(one);
    await server.dropDatabase(other);
  });
});
