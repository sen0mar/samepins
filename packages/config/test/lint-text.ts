import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';

/** One lint finding, reduced to what the tests compare. */
export interface Finding {
  rule: string | null;
  severity: 'warn' | 'error';
}

/** Lints a snippet as if it lived at `filePath`, with only the given config (no type info). */
export async function lintText(
  config: Linter.Config[],
  code: string,
  filePath: string,
): Promise<Finding[]> {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser } },
      ...config,
    ],
  });
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => ({
    rule: m.ruleId,
    severity: m.severity === 2 ? 'error' : 'warn',
  }));
}

/** `count` non-blank lines of code. */
export const codeLines = (count: number): string =>
  Array.from({ length: count }, (_, i) => `export const v${String(i)} = ${String(i)};`).join('\n');

/** A function whose body is `bodyLines` statements long (+2 lines for its signature and brace). */
export const functionOfLines = (bodyLines: number): string =>
  `export function f(): number {\n${'  void 0;\n'.repeat(bodyLines)}  return 1;\n}`;

/** A function with cyclomatic complexity `n` (n - 1 `if` branches). */
export const functionOfComplexity = (n: number): string =>
  `export function f(a: number): number {\n${Array.from({ length: n - 1 }, (_, i) => `  if (a === ${String(i)}) return ${String(i)};`).join('\n')}\n  return -1;\n}`;

/** A function taking `n` parameters. */
export const functionOfParams = (n: number): string =>
  `export function f(${Array.from({ length: n }, (_, i) => `p${String(i)}: number`).join(', ')}): void {}`;

/** A function with blocks nested `n` levels deep. */
export const functionOfDepth = (n: number): string =>
  `export function f(a: boolean): void {\n${'if (a) {\n'.repeat(n)}void 0;\n${'}\n'.repeat(n)}}`;
