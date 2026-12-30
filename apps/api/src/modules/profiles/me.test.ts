import { captureLines } from '@samepins/test-utils';
import { expect, it } from 'vitest';
import { newMember, startTestApp } from '../../test/sign-in-app';
import { createLogger } from '../../shared/logger';

it('writes who was signed in to the log by id, never by name or email', async () => {
  const log = captureLines();
  const app = await startTestApp({ logger: createLogger('info', log.stream) });
  const { visitor, email } = await newMember(app);

  const response = await visitor.get('/api/v1/me');
  await app.stop();

  const lines = JSON.stringify(log.lines);
  expect(lines).toContain(`"userId":"${(response.body as { id: string }).id}"`);
  expect(lines).not.toContain(email);
  expect(lines).not.toContain('Ana');
});
