// @ts-check
import { builtinRules } from 'eslint/use-at-your-own-risk';
import { LIMITS, SIZE_EXEMPT, TEST_FILES } from './limits.js';

/** @typedef {import('eslint').Linter.Config} Config */

const SIZE_RULES = ['max-lines', 'max-lines-per-function', 'complexity', 'max-params', 'max-depth'];

/**
 * ESLint can set a rule only once per file, so the soft limits (warnings) run as copies of
 * the core rules under the `soft/` prefix, next to the core rules that hold the hard limits.
 * @type {import('eslint').ESLint.Plugin}
 */
const softPlugin = {
  meta: { name: 'soft-limits' },
  rules: Object.fromEntries(
    SIZE_RULES.map((name) => {
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- ESLint offers no other way to reuse a core rule; the size-limits tests fail if it is removed
      const rule = builtinRules.get(name);

      if (!rule) throw new Error(`ESLint has no core rule "${name}"`);

      return [name, rule];
    }),
  ),
};

/**
 * @param {'warn' | 'error'} level
 * @param {string} rule
 * @param {number} max
 * @returns {Record<string, import('eslint').Linter.RuleEntry>}
 */
const lines = (level, rule, max) => ({
  [rule]: [level, { max, skipBlankLines: true, skipComments: true }],
});

/**
 * @param {'soft' | 'hard'} kind
 * @returns {Record<string, import('eslint').Linter.RuleEntry>}
 */
const limitsOf = (kind) => {
  const level = kind === 'soft' ? 'warn' : 'error';
  const prefix = kind === 'soft' ? 'soft/' : '';

  return {
    ...lines(level, `${prefix}max-lines`, LIMITS.sourceFileLines[kind]),
    ...lines(level, `${prefix}max-lines-per-function`, LIMITS.functionLines[kind]),
    [`${prefix}complexity`]: [level, LIMITS.complexity[kind]],
    [`${prefix}max-params`]: [level, LIMITS.params[kind]],
    [`${prefix}max-depth`]: [level, LIMITS.nestingDepth[kind]],
  };
};

/** Size and complexity limits, with stricter file limits for components and looser ones for tests. */
/** @type {Config[]} */
export const sizeLimits = [
  {
    name: 'samepins/size-limits',
    files: ['**/*.{ts,tsx,js,mjs}'],
    ignores: SIZE_EXEMPT,
    plugins: { soft: softPlugin },
    rules: { ...limitsOf('soft'), ...limitsOf('hard') },
  },
  {
    name: 'samepins/size-limits/components',
    files: ['**/*.tsx'],
    ignores: SIZE_EXEMPT,
    rules: {
      ...lines('warn', 'soft/max-lines', LIMITS.componentFileLines.soft),
      ...lines('error', 'max-lines', LIMITS.componentFileLines.hard),
    },
  },
  {
    name: 'samepins/size-limits/tests',
    files: TEST_FILES,
    rules: {
      'soft/max-lines': 'off',
      ...lines('error', 'max-lines', LIMITS.testFileLines.hard),
      'soft/max-lines-per-function': 'off',
      'max-lines-per-function': 'off',
    },
  },
];
