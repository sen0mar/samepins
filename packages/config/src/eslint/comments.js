// @ts-check
import eslintComments from '@eslint-community/eslint-plugin-eslint-comments';

/**
 * `eslint-disable` only with a written reason (`-- why`), never file-wide without naming rules.
 * @type {import('eslint').Linter.Config[]}
 */
export const comments = [
  {
    name: 'samepins/comments',
    plugins: { '@eslint-community/eslint-comments': eslintComments },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      '@eslint-community/eslint-comments/require-description': 'error',
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      '@eslint-community/eslint-comments/disable-enable-pair': 'error',
      '@eslint-community/eslint-comments/no-unused-enable': 'error',
    },
  },
];
