import { createTestDatabase, testServer } from '@samepins/test-utils';
import { expect, it } from 'vitest';
import { ROLES } from '../roles';
import { runSeedCommand } from './seed-command';

it('adds the sample guide and says where it is', async () => {
  const { superuserUrl, password } = testServer();
  const database = await createTestDatabase();

  const message = await runSeedCommand({
    DATABASE_SUPERUSER_URL: superuserUrl,
    DATABASE_NAME: database.name,
    RTI_OWNER_PASSWORD: password,
  });

  expect(message).toContain('/g/SampLeLsbn');
  expect(await database.query(ROLES.app, 'SELECT code FROM app.guides')).toEqual([
    { code: 'SampLeLsbn' },
  ]);
  await database.drop();
});

it('names a wrong setting', async () => {
  await expect(runSeedCommand({})).rejects.toThrow('DATABASE_SUPERUSER_URL');
});
