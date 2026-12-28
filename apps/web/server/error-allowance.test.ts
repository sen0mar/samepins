// @vitest-environment node
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_ALLOWANCE_PATH } from '~/lib/error-tracking/error-allowance';
import { errorAllowance } from './error-allowance';

const name = (error: number) => String(error).padStart(64, '0');

function ask() {
  const app = express().use(errorAllowance());

  return async (error: string) => {
    const response = await request(app).get(`${ERROR_ALLOWANCE_PATH}${error}`);

    return response;
  };
}

describe('the errors all visitors together may send', () => {
  it('is each error five times a day: some browsers ask, but block Sentry', async () => {
    const answer = ask();

    for (let visitor = 0; visitor < 5; visitor += 1) {
      expect((await answer(name(1))).body).toEqual({ maySend: true });
    }
    expect((await answer(name(1))).body).toEqual({ maySend: false });
    expect((await answer(name(2))).body).toEqual({ maySend: true });
  });

  it('is 30 a day at most', async () => {
    const answer = ask();
    const answers: unknown[] = [];
    for (let error = 0; error < 40; error += 1) answers.push((await answer(name(error))).body);

    expect(answers.filter((body) => JSON.stringify(body).includes('true'))).toHaveLength(30);
  });

  it('is counted for each question: no cache may answer', async () => {
    expect((await ask()(name(1))).headers['cache-control']).toBe('no-store');
  });

  it('takes nothing but the name of an error', async () => {
    expect((await ask()('jane@example.com')).status).toBe(404);
  });
});
