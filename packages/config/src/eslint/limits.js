// @ts-check
/**
 * Code size and quality limits: the single source of the numbers in
 * docs/tech-stack/practices.md "Code size and quality limits".
 * `soft` = warning (flag in the PR, keep only if justified), `hard` = error (CI fails).
 * Blank lines and comments are not counted.
 */
export const LIMITS = {
  sourceFileLines: { soft: 250, hard: 400 },
  componentFileLines: { soft: 150, hard: 250 },
  testFileLines: { hard: 500 },
  functionLines: { soft: 50, hard: 80 },
  complexity: { soft: 10, hard: 15 },
  params: { soft: 3, hard: 4 },
  nestingDepth: { soft: 3, hard: 4 },
};

/** Tool config files (eslint.config.js, vitest.config.ts…). */
export const CONFIG_FILES = ['**/*.config.{js,ts,mjs,cjs}', '**/.size-limit.js'];

export const TEST_FILES = ['**/*.test.{ts,tsx}'];

/** Files exempt from the size limits: generated code, DB schema, locales, shadcn primitives, config. */
export const SIZE_EXEMPT = [
  '**/migrations/**',
  '**/generated/**',
  '**/db/src/schema/**',
  '**/locales/**',
  '**/components/ui/**',
  ...CONFIG_FILES,
];
