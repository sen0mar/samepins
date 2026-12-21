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
    { name: 'source file lines', soft: 250, hard: 400, filePath: 'src/example.ts' },
    { name: 'component file lines', soft: 150, hard: 250, filePath: 'src/example.tsx' },
  ])('$name: warning above $soft, error above $hard', async ({ soft, hard, filePath }) => {
    expect(await severities(codeLines(soft), filePath)).toEqual([]);
    expect(await severities(codeLines(soft + 1), filePath)).toEqual(['warn']);
    expect(await severities(codeLines(hard + 1), filePath)).toContain('error');
  });

  it('does not count blank lines or comments', async () => {
    const padded = codeLines(250)
      .split('\n')
      .map((line) => `${line}\n\n// note`)
      .join('\n');

    expect(await severities(padded)).toEqual([]);
  });

  it.each([
    { name: 'function lines', soft: 50, hard: 80, make: (n: number) => functionOfLines(n - 3) },
    { name: 'complexity', soft: 10, hard: 15, make: functionOfComplexity },
    { name: 'parameters', soft: 3, hard: 4, make: functionOfParams },
    { name: 'nesting depth', soft: 3, hard: 4, make: functionOfDepth },
  ])('$name: warning above $soft, error above $hard', async ({ soft, hard, make }) => {
    expect(await severities(make(soft))).toEqual([]);
    expect(await severities(make(soft + 1))).toEqual(['warn']);
    expect(await severities(make(hard + 1))).toContain('error');
  });

  it('gives test files a 500-line limit and no function limit', async () => {
    const path = 'src/example.test.ts';

    expect(await severities(`${codeLines(300)}\n${functionOfLines(120)}`, path)).toEqual([]);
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
