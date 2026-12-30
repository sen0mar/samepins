import express from 'express';
import pino from 'pino';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { problemHandler } from './errors';
import { onlyFromOurSite } from './same-site';

const app = express();
app.use(onlyFromOurSite('https://samepins.com'));
app.use(express.json());
app.all('/thing', (_req, res) => {
  res.json({ status: 'ok' });
});
app.use(problemHandler({ logger: pino({ level: 'silent' }) }));

describe('a request that changes something', () => {
  it.each([
    ['our own address', { Origin: 'https://samepins.com' }],
    ['the browser saying it is the same site', { 'Sec-Fetch-Site': 'same-origin' }],
  ])('passes with %s', async (_what, headers) => {
    const response = await request(app).post('/thing').set(headers).send({ a: 1 });

    expect(response.status).toBe(200);
  });

  it.each([
    ['another site', { Origin: 'https://evil.example' }],
    ['a name that starts like ours', { Origin: 'https://samepins.com.evil.example' }],
    ['no sign of where it comes from', {}],
    [
      'another site, whatever else it says',
      {
        Origin: 'https://evil.example',
        'Sec-Fetch-Site': 'same-origin',
      },
    ],
  ])('is refused with %s', async (_what, headers) => {
    const response = await request(app).post('/thing').set(headers).send({ a: 1 });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'WRONG_ORIGIN' });
  });

  it('is refused when its body is a form, which any site can send', async () => {
    const response = await request(app)
      .post('/thing')
      .set('Origin', 'https://samepins.com')
      .type('form')
      .send('a=1');

    expect(response.status).toBe(415);
    expect(response.body).toMatchObject({ code: 'UNSUPPORTED_MEDIA_TYPE' });
  });

  it('needs no body', async () => {
    const response = await request(app).post('/thing').set('Origin', 'https://samepins.com');

    expect(response.status).toBe(200);
  });
});

it('lets anyone read', async () => {
  expect((await request(app).get('/thing')).status).toBe(200);
});
