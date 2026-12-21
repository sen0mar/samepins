import { describe, expect, it } from 'vitest';
import {
  codeLines,
  functionOfComplexity,
  functionOfDepth,
  functionOfLines,
  functionOfParams,
  lintText,
  type Finding,
} from '../../test/lint-text.js';
import { sizeLimits } from './size-limits.js';

const lint = (code: string, filePath = 'src/example.ts'): Promise<Finding[]> =>
  lintText(sizeLimits, code, filePath);

const severities = async (code: string, filePath?: string): Promise<string[]> =>
  (await lint(code, filePath)).map((f) => f.severity);

// Limits from docs/tech-stack/practices.md "Code size and quality limits":
// warning above the first number, error above the second.
describe('size limits', () => {
  it.each([
    ['source file lines', 250, 400, 'src/example.ts'],
    ['component file lines', 150, 250, 'src/example.tsx'],
  ])('%s: warning above %i, error above %i', async (_name, warnAt, errorAt, filePath) => {
    expect(await severities(codeLines(warnAt), filePath)).toEqual([]);
    expect(await severities(codeLines(warnAt + 1), filePath)).toEqual(['warn']);
    expect(await severities(codeLines(errorAt + 1), filePath)).toContain('error');
  });

  it('does not count blank lines or comments', async () => {
    const padded = codeLines(250)
      .split('\n')
      .map((line) => `${line}\n\n// note`)
      .join('\n');
    expect(await severities(padded)).toEqual([]);
  });

  it.each([
    ['function lines', (n: number) => functionOfLines(n - 3), 50, 80],
    ['complexity', functionOfComplexity, 10, 15],
    ['parameters', functionOfParams, 3, 4],
    ['nesting depth', functionOfDepth, 3, 4],
  ])('%s: warns above the soft limit, errors above the hard one', async (_name, make, soft, hard) => {
    expect(await severities(make(soft))).toEqual([]);
    expect(await severities(make(soft + 1))).toEqual(['warn']);
    expect(await severities(make(hard + 1))).toContain('error');
  });

  it('gives test files a 500-line limit and no function limit', async () => {
    const path = 'src/example.test.ts';
    expect(await severities(`${codeLines(450)}\n${functionOfLines(120)}`, path)).toEqual([]);
    expect(await severities(codeLines(501), path)).toEqual(['error']);
  });

  it.each([
    'src/db/src/schema/guides.ts',
    'packages/db/migrations/0001_init.ts',
    'app/locales/en.ts',
    'app/components/ui/button.tsx',
    'vitest.config.ts',
  ])('exempts generated, schema, locale and config files: %s', async (filePath) => {
    expect(await severities(codeLines(1000), filePath)).toEqual([]);
  });
});
