import { problemSchema } from '@samepins/shared';
import { describe, expect, it } from 'vitest';
import { readProblem } from './read-problem';

const PROBLEM = {
  type: 'about:blank',
  title: 'Validation failed',
  status: 400,
  code: 'VALIDATION_FAILED',
  detail: 'Check the fields',
  requestId: 'req-1',
  errors: [{ path: 'email', code: 'invalid_format' }],
};

const without = (key: keyof typeof PROBLEM) => ({ ...PROBLEM, [key]: undefined });

// The browser's own check must say the same as the schema the API answers with.
describe('readProblem', () => {
  it.each([
    ['a full problem', PROBLEM],
    ['one without a detail', without('detail')],
    ['one without a request id', without('requestId')],
    ['one without field errors', without('errors')],
    ['one with no field error in its list', { ...PROBLEM, errors: [] }],
    ['one with a key we do not know', { ...PROBLEM, extra: true }],
  ])('reads %s', (_what, body) => {
    expect(problemSchema.safeParse(body).success).toBe(true);
    expect(readProblem(body)).toBe(body);
  });

  it.each([
    ['nothing', null],
    ['a text', 'Bad gateway'],
    ['a list', [PROBLEM]],
    ['no type', without('type')],
    ['no title', without('title')],
    ['no status', without('status')],
    ['a status that is no whole number', { ...PROBLEM, status: 400.5 }],
    ['no code', without('code')],
    ['a code this build does not know', { ...PROBLEM, code: 'FROM_A_NEWER_API' }],
    ['a detail that is no text', { ...PROBLEM, detail: 1 }],
    ['a request id that is no text', { ...PROBLEM, requestId: null }],
    ['field errors that are no list', { ...PROBLEM, errors: {} }],
    ['an empty field error', { ...PROBLEM, errors: [null] }],
    ['a field error without a code', { ...PROBLEM, errors: [{ path: 'email' }] }],
  ])('refuses %s', (_what, body) => {
    expect(problemSchema.safeParse(body).success).toBe(false);
    expect(readProblem(body)).toBeUndefined();
  });
});
