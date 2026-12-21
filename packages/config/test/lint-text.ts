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

/** `count` lines of the form `fn(0)`, `fn(1)`… joined by `separator`. */
const repeatIndexed = (count: number, fn: (i: string) => string, separator = '\n'): string =>
  Array.from({ length: count }, (_, i) => fn(String(i))).join(separator);

/** `count` non-blank lines of code. */
export const codeLines = (count: number): string =>
  repeatIndexed(count, (i) => `export const v${i} = ${i};`);

/** A function whose body is `bodyLines` statements long (+2 lines for its signature and brace). */
export const functionOfLines = (bodyLines: number): string => {
  const body = '  void 0;\n'.repeat(bodyLines);

  return `export function f(): number {\n${body}  return 1;\n}`;
};

/** A function with cyclomatic complexity `n` (n - 1 `if` branches). */
export const functionOfComplexity = (n: number): string => {
  const branches = repeatIndexed(n - 1, (i) => `  if (a === ${i}) return ${i};`);

  return `export function f(a: number): number {\n${branches}\n  return -1;\n}`;
};

/** A function taking `n` parameters. */
export const functionOfParams = (n: number): string => {
  const params = repeatIndexed(n, (i) => `p${i}: number`, ', ');

  return `export function f(${params}): void {}`;
};

/** A function with blocks nested `n` levels deep. */
export const functionOfDepth = (n: number): string => {
  const open = 'if (a) {\n'.repeat(n);
  const close = '}\n'.repeat(n);

  return `export function f(a: boolean): void {\n${open}void 0;\n${close}}`;
};
