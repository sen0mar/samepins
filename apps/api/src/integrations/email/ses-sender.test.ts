import { SESv2Client } from '@aws-sdk/client-sesv2';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { createSesSender } from './ses-sender';

const SES = 'https://email.eu-west-1.amazonaws.com/v2/email/outbound-emails';

const MESSAGE = {
  to: 'ana@example.com',
  subject: 'Ton code à 6 chiffres',
  html: '<p>123456</p>',
  text: '123456',
};

const aws = setupServer();
const sender = createSesSender(
  new SESv2Client({
    region: 'eu-west-1',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    maxAttempts: 1,
  }),
);

beforeAll(() => {
  aws.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  aws.resetHandlers();
});
afterAll(() => {
  aws.close();
});

it('sends as no-reply@samepins.com, with our settings, to one person', async () => {
  let sent: unknown;
  aws.use(
    http.post(SES, async ({ request }) => {
      sent = await request.json();

      return HttpResponse.json({ MessageId: '1' });
    }),
  );

  await expect(sender.send(MESSAGE)).resolves.toBe('1');

  expect(sent).toEqual({
    FromEmailAddress: 'Samepins <no-reply@samepins.com>',
    ConfigurationSetName: 'samepins',
    Destination: { ToAddresses: ['ana@example.com'] },
    Content: {
      Simple: {
        Subject: { Data: 'Ton code à 6 chiffres', Charset: 'UTF-8' },
        Body: {
          Html: { Data: '<p>123456</p>', Charset: 'UTF-8' },
          Text: { Data: '123456', Charset: 'UTF-8' },
        },
      },
    },
  });
});

it('fails without repeating the address AWS puts in its answer', async () => {
  aws.use(
    http.post(SES, () =>
      HttpResponse.json(
        { message: 'Email address is not verified: ana@example.com' },
        { status: 400, headers: { 'x-amzn-errortype': 'MessageRejected' } },
      ),
    ),
  );

  const error: unknown = await sender.send(MESSAGE).catch((reason: unknown) => reason);

  expect(error).toBeInstanceOf(Error);
  expect(String(error)).toContain('MessageRejected');
  expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain('ana@');
  expect((error as Error).cause).toBeUndefined();
});
