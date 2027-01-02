import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '~/test/msw';
import { ERROR_ALLOWANCE_PATH } from './error-allowance';
import { maySend } from './may-send';

const answerWith = (body: unknown) => {
  server.use(
    http.get(`*${ERROR_ALLOWANCE_PATH}:name`, ({ params }) =>
      params['name'] === 'abc' ? HttpResponse.json(body as object) : HttpResponse.error(),
    ),
  );
};

describe('maySend', () => {
  it.each([true, false])('passes on the answer of our web server: %s', async (answer) => {
    answerWith({ maySend: answer });

    await expect(maySend('abc')).resolves.toBe(answer);
  });

  it.each([[null], ['yes'], [{}], [{ maySend: 'true' }], [{ maySend: 1 }]])(
    'takes %j for a no',
    async (answer) => {
      answerWith(answer);

      await expect(maySend('abc')).resolves.toBe(false);
    },
  );
});
