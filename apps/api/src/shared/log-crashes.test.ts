import { execFile } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { captureLines, startFakeSentry } from '@samepins/test-utils';
import { describe, expect, it, vi } from 'vitest';
import * as loggers from './logger';

const API = resolve(import.meta.dirname, '../..');
const PRIVATE = 'madeup';

interface Crash {
  exitCode: unknown;
  stdout: string;
  stderr: string;
}

/** Runs a program of its own, because a real crash would stop the tests. */
function run(args: string[], env: Record<string, string> = {}): Promise<Crash> {
  return new Promise((done) => {
    execFile(
      process.execPath,
      ['--import', 'tsx', ...args],
      { cwd: API, env: { PATH: process.env['PATH'], ...env } },
      (error, stdout, stderr) => {
        done({ exitCode: error?.code ?? 0, stdout, stderr });
      },
    );
  });
}

function crashWith(code: string, env?: Record<string, string>): Promise<Crash> {
  const failedQuery = `Object.assign(new Error('Failed query: select $1\\nparams: ${PRIVATE}'), {
    query: 'select $1', params: ['${PRIVATE}'],
    cause: Object.assign(new Error('refused'), { code: '23502', detail: '${PRIVATE}' }) })`;

  const program = `await import('./src/shared/log-crashes.ts'); const failedQuery = ${failedQuery}; ${code}`;

  return run(['--input-type=module', '--eval', program], env);
}

describe('a crash', () => {
  it.each([
    ['an error nothing caught', 'setTimeout(() => { throw failedQuery; });'],
    [
      'a promise nothing waits for',
      'void Promise.reject(failedQuery); setTimeout(() => {}, 5000);',
    ],
    ['a program that fails at its start', 'await Promise.reject(failedQuery);'],
    ['a text thrown as an error', 'setTimeout(() => { throw failedQuery.message; });'],
  ])('is one line in our log, without values, and stops the program: %s', async (_name, code) => {
    const { exitCode, stdout, stderr } = await crashWith(code);

    expect(stdout + stderr).not.toContain(PRIVATE);
    expect(stdout.trim().split('\n')).toHaveLength(1);
    expect(JSON.parse(stdout)).toMatchObject({ level: 'fatal', msg: 'crashed' });
    expect(stdout).toContain('Failed query: select $1');
    expect(exitCode).toBe(1);
  });

  // The Jobs crash when they would have ended, the server after it has started.
  const LATE_CRASH = `data:text/javascript,
    const crash = () => { throw new Error('boom'); };
    process.once('beforeExit', crash);
    setTimeout(crash, 3000).unref();`;

  it.concurrent.each(['server', 'migrate', 'bootstrap', 'clear-pages', 'smoke-test'])(
    'of %s.ts goes through our log too',
    async (program) => {
      const { exitCode, stdout } = await run(['--import', LATE_CRASH, `src/${program}.ts`], {
        DATABASE_URL: 'postgres://nobody:x@127.0.0.1:1/none',
        PORT: '0',
        OPS_PORT: '0',
      });

      expect(stdout).toContain('"msg":"crashed"');
      expect(exitCode).toBe(1);
    },
    20_000,
  );
});

describe('a crash, with Sentry', () => {
  /** Like a new pod: nothing of an earlier crash. */
  const newPod = () => ({ TMPDIR: mkdtempSync(join(tmpdir(), 'crash-')) });

  // A program that would go on by itself, so only our own code can stop it.
  const CRASH = 'setInterval(() => {}, 1000); setTimeout(() => { throw failedQuery; });';

  it('goes there too, without values, and still stops the program', async () => {
    const sentry = await startFakeSentry();
    const { exitCode, stdout } = await crashWith(CRASH, {
      ...newPod(),
      SENTRY_DSN: sentry.dsn,
      RELEASE: 'abc123',
    });
    await sentry.stop();

    expect(exitCode).toBe(1);
    expect(stdout.trim().split('\n')).toHaveLength(1);
    expect(sentry.received).toHaveLength(1);
    expect(sentry.received[0]).toContain('Failed query: select $1');
    expect(sentry.received[0]).not.toContain(PRIVATE);
    expect(sentry.events()[0]).toMatchObject({ release: 'abc123', tags: { part: 'api' } });
  });

  it('goes there once an hour when the pod crashes again and again', async () => {
    const sentry = await startFakeSentry();
    const env = { ...newPod(), SENTRY_DSN: sentry.dsn };
    const first = await crashWith(CRASH, env);
    const second = await crashWith(CRASH, env);
    await sentry.stop();

    expect([first.exitCode, second.exitCode]).toEqual([1, 1]);
    expect(second.stdout).toContain('"msg":"crashed"');
    expect(sentry.received).toHaveLength(1);
  });

  it.each([
    ['is down', 'http://key@127.0.0.1:1/1'],
    ['has a wrong address', 'nonsense'],
  ])('is the same without it, when Sentry %s', async (_name, dsn) => {
    const { exitCode, stdout, stderr } = await crashWith(CRASH, { ...newPod(), SENTRY_DSN: dsn });

    expect(exitCode).toBe(1);
    expect(stdout.trim().split('\n')).toHaveLength(1);
    expect(stderr).toBe('');
  });

  it('stops at once when the program crashes again meanwhile', async () => {
    const sentry = await startFakeSentry({ isSilent: true });
    const start = performance.now();
    const twice = `${CRASH} setTimeout(() => { throw new Error('again'); }, 50);`;
    const { exitCode, stdout } = await crashWith(twice, { ...newPod(), SENTRY_DSN: sentry.dsn });
    await sentry.stop();

    expect(exitCode).toBe(1);
    expect(stdout.trim().split('\n')).toHaveLength(2);
    expect(performance.now() - start).toBeLessThan(5_000);
  });
});

describe('the crash handler', () => {
  it('writes the line before it stops the program', async () => {
    const { lines, stream } = captureLines<{ msg: string }>();
    const logger = loggers.createLogger('info', stream);
    vi.spyOn(loggers, 'createLogger').mockReturnValue(logger);
    const listen = vi.spyOn(process, 'on').mockReturnValue(process);
    const linesAtExit: number[] = [];
    vi.spyOn(process, 'exit').mockImplementation(() => {
      linesAtExit.push(lines.length);

      return undefined as never;
    });

    await import('./log-crashes');
    const [event, handle] = listen.mock.calls[0] as [string, (error: Error) => void];
    handle(new Error('boom'));
    vi.restoreAllMocks();

    expect(event).toBe('uncaughtException');
    expect(linesAtExit).toEqual([1]);
    expect(lines[0]).toMatchObject({ msg: 'crashed' });
  });
});
