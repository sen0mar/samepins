import { ROLES } from '@samepins/db';
import { captureLines, createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { DrizzleQueryError, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import express from 'express';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLogger } from './logger';
import { requestLogger } from './request-logger';

// Made up. Every value holds this word, so one search finds any that got through.
const PRIVATE = 'madeup';

interface Line {
  msg: string;
  err: Record<string, unknown> & { type: string; message: string; stack: string };
}

function captureLogs() {
  const { lines, stream } = captureLines<Line>();

  return { lines, logger: createLogger('info', stream) };
}

/** Logs the error the way our error handler does, and gives back what was written. */
function logged(error: unknown): Line {
  const { lines, logger } = captureLogs();
  logger.error({ err: error }, 'Something went wrong');

  const [line] = lines;
  if (!line) throw new Error('nothing was logged');

  return line;
}

function failedQuery(params: unknown[], cause = new Error('null value')): DrizzleQueryError {
  return new DrizzleQueryError('insert into t values ($1)', params, cause);
}

/** What `pg` throws: the row is in `detail`. */
function postgresError(message = 'null value', extra: object = {}): Error {
  return Object.assign(new pg.DatabaseError(message, 1, 'error'), {
    code: '23502',
    detail: `Failing row contains (${PRIVATE}).`,
    where: `COPY t, line 1: "${PRIVATE}"`,
    ...extra,
  });
}

/** Its stack trace, once read, keeps the first message. */
function changedLater(error: Error): Error {
  if (!error.stack?.includes(PRIVATE)) throw new Error('this would prove nothing');
  error.message = 'changed';

  return error;
}

function fail(): never {
  throw new Error('not readable');
}

describe('a logged database error', () => {
  it('keeps the query, the cause and the stack trace, without the values', () => {
    const line = logged(failedQuery([`${PRIVATE}-session`], postgresError()));

    expect(JSON.stringify(line)).not.toContain(PRIVATE);
    expect(line.err).toMatchObject({
      type: 'DrizzleQueryError',
      message: 'Failed query: insert into t values ($1): null value',
      query: 'insert into t values ($1)',
    });
    expect(line.err.stack).toMatch(/\n {4}at failedQuery .*\n[^]*caused by: .*null value\n {4}at /);
    expect(line.err).not.toHaveProperty('params');
  });

  it.each([
    ['a value that looks like a stack trace', [`x\n    at ${PRIVATE} (a.js:1:1)\n${PRIVATE}`]],
    ['a list nested three levels deep', [[[[PRIVATE]]]]],
    ['a value that looks like the list of values', [`${PRIVATE}\nparams: ${PRIVATE}`]],
    ['an object', [{ street: PRIVATE }]],
  ])('hides %s', (_name, params) => {
    const line = logged(failedQuery(params));

    expect(JSON.stringify(line)).not.toContain(PRIVATE);
    expect(line.err.stack).toContain('at failedQuery');
  });

  it("hides Postgres' details, and keeps what helps to find the bug", () => {
    const line = logged(postgresError('null value', { table: 'users', constraint: 'users_pk' }));

    expect(JSON.stringify(line)).not.toContain(PRIVATE);
    expect(line.err).toMatchObject({ code: '23502', table: 'users', constraint: 'users_pk' });
  });

  it.each([
    ['22P02', 'invalid input syntax for type uuid: '],
    ['42601', 'syntax error in tsquery: '],
  ])('hides a value that Postgres quotes in its message (%s)', (code, text) => {
    const line = logged(postgresError(`${text}"${PRIVATE}"x"`, { code }));

    expect(JSON.stringify(line)).not.toContain(PRIVATE);
    expect(line.err.message).toBe(`${text}<value>`);
    expect(line.err.stack).toContain('at postgresError');
  });

  it.each([
    [
      'a cause of a cause',
      new Error('a', { cause: new Error('b', { cause: failedQuery([PRIVATE]) }) }),
    ],
    [
      'a cause that is not an error',
      new Error('a', { cause: Object.assign({}, postgresError(), { params: [PRIVATE] }) }),
    ],
    ['several errors in one', new AggregateError([failedQuery([PRIVATE]), postgresError()], 'a')],
    ['an error in a property', Object.assign(new Error('a'), { first: failedQuery([PRIVATE]) })],
    ['a message that repeats another', new Error(`a: ${failedQuery([PRIVATE]).message}`)],
    ['a message changed later', changedLater(failedQuery([PRIVATE]))],
    [
      'the same, quoted by Postgres',
      changedLater(postgresError(`"${PRIVATE}"`, { code: '22P02' })),
    ],
    [
      'a cause that is a function',
      Object.assign(new Error('a'), { cause: () => failedQuery([PRIVATE]) }),
    ],
    ['a text', String(failedQuery([PRIVATE]))],
    ['an object with a message', { message: failedQuery([PRIVATE]).message }],
  ])('hides the values in %s', (_name, error) => {
    expect(JSON.stringify(logged(error))).not.toContain(PRIVATE);
  });

  it('leaves the error itself as it was: other code may still read it', () => {
    const error = failedQuery([PRIVATE], postgresError());
    logged(error);

    expect(error.params).toEqual([PRIVATE]);
    expect(error.message).toContain(PRIVATE);
    expect(error.cause).toHaveProperty('detail');
  });
});

describe('any other logged error', () => {
  it('stays complete', () => {
    const { err } = logged(Object.assign(new TypeError('boom'), { code: 'E_BOOM' }));

    expect(err).toMatchObject({ type: 'TypeError', message: 'boom', code: 'E_BOOM' });
    expect(err.stack).toMatch(/^TypeError: boom\n {4}at /);
  });

  it('keeps fields and words that only look like those of a database error', () => {
    const { err } = logged(
      Object.assign(new Error('Unknown url params: page'), {
        detail: 'ECONNREFUSED',
        params: { max: 3 },
      }),
    );

    expect(err).toMatchObject({
      message: 'Unknown url params: page',
      detail: 'ECONNREFUSED',
      params: { max: 3 },
    });
  });

  it('keeps its calls when its message was changed later', () => {
    const error = new Error('first');
    expect(error.stack).toContain('first');
    error.message = 'second';

    expect(logged(error).err.stack).toMatch(/\n {4}at /);
  });

  it('may be the timeout of a request, alone or as a cause', () => {
    const timeout = new DOMException('Too slow', 'TimeoutError');

    expect(logged(timeout).err).toMatchObject({ type: 'DOMException', message: 'Too slow' });
    expect(logged(new Error('a', { cause: timeout })).err.message).toBe('a: Too slow');
  });

  it.each([
    ['no message', Object.assign(new Error('a'), { message: undefined })],
    ['a message that is no text', Object.assign(new Error('a'), { message: { a: 1 } })],
    ['a stack that is no text', Object.assign(failedQuery([PRIVATE]), { stack: [PRIVATE] })],
    ['a field that cannot be read', Object.defineProperty(new Error('a'), 'b', { get: fail })],
  ])('never stops the logger: %s', (_name, error) => {
    const line = logged(error);

    expect(line.msg).toBe('Something went wrong');
    expect(JSON.stringify(line)).not.toContain(PRIVATE);
  });

  it('loses only the field that cannot be read', () => {
    const error = Object.assign(new Error('important'), { code: 'E_BOOM' });
    const { err } = logged(Object.defineProperty(error, 'b', { get: fail, enumerable: true }));

    expect(err).toMatchObject({ message: 'important', code: 'E_BOOM' });
    expect(err.stack).toMatch(/^Error: important\n {4}at /);
  });

  it('may point back to itself', () => {
    const error = new Error('round');
    error.cause = error;

    const list: unknown[] = [];
    list.push(list);
    Object.assign(error, { list });

    expect(logged(error).err.message).toContain('round');
  });

  it.each(['text', undefined, null])('may be no error at all: %s', (thrown) => {
    expect(logged(thrown).msg).toBe('Something went wrong');
  });
});

describe('the message of a line', () => {
  it('never repeats the values when the caller gives no message', () => {
    const { lines, logger } = captureLogs();

    logger.error(failedQuery([PRIVATE]));
    logger.error({ err: failedQuery([PRIVATE]) });
    logger.child({ requestId: '1' }).error({ err: failedQuery([PRIVATE]) });

    logger.error('failed: %o', failedQuery([PRIVATE]));

    expect(lines).toHaveLength(4);
    expect(JSON.stringify(lines)).not.toContain(PRIVATE);
    expect(lines[0]?.msg).toBe('Failed query: insert into t values ($1)');
  });
});

describe('the request log', () => {
  it('hides the values of an error that broke a response', async () => {
    const { lines, logger } = captureLogs();
    const app = express();
    app.use(requestLogger(logger));
    app.get('/', (req, res) => {
      req.log.error({ err: failedQuery([PRIVATE]) }, 'from a route');
      req.log.child({ err: failedQuery([PRIVATE]) }).error('from a child');
      req.log.child({ err: Object.freeze(new Error('frozen')) }).error('frozen');
      Object.assign(res, { err: failedQuery([PRIVATE]) });
      res.status(500).end();
    });

    await request(app).get('/');

    expect(lines.map((line) => line.msg)).toEqual([
      'from a route',
      'from a child',
      'frozen',
      'request errored',
    ]);
    expect(JSON.stringify(lines)).not.toContain(PRIVATE);
    expect(lines[3]).toMatchObject({ req: { method: 'GET' }, res: { statusCode: 500 } });
    expect(lines[3]?.err.stack).toContain('at failedQuery');
  });
});

describe('a real failed query', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
    await database.query(
      ROLES.owner,
      'CREATE TABLE streets (street text, city text NOT NULL, n int)',
    );
  });

  afterAll(async () => {
    await database.drop();
  });

  it.each([
    ['a refused row', sql`INSERT INTO streets VALUES (${`Rue ${PRIVATE}`}, ${null})`],
    ['a value of the wrong kind', sql`INSERT INTO streets VALUES ('', '', ${PRIVATE})`],
  ])('leaves no value in the log: %s', async (_name, query) => {
    const client = new pg.Client({ connectionString: database.urlFor(ROLES.owner) });
    await client.connect();
    const error = await drizzle({ client })
      .execute(query)
      .catch((thrown: unknown) => thrown);
    await client.end();

    expect(error).toBeInstanceOf(DrizzleQueryError);
    expect(JSON.stringify([error, (error as Error).message])).toContain(PRIVATE);

    const line = logged(error);

    expect(JSON.stringify(line)).not.toContain(PRIVATE);
    expect(line.err.message).toContain('INSERT INTO streets');
  });
});
