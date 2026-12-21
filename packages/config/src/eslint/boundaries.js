// @ts-check
import boundariesPlugin from 'eslint-plugin-boundaries';

/**
 * Import rules (CLAUDE.md "Always"): code outside an API module or a web feature imports it
 * only through its index.ts. Layer order (routes → service → repository, routes → features →
 * components) is added with the apps themselves.
 * @type {import('eslint').Linter.Config[]}
 */
export const boundaries = [
  {
    name: 'samepins/boundaries',
    files: ['**/*.{ts,tsx}'],
    plugins: { boundaries: boundariesPlugin },
    settings: {
      'boundaries/elements': [
        { type: 'module', pattern: 'src/modules/*' },
        { type: 'feature', pattern: 'app/features/*' },
      ],
      'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js'] } },
    },
    rules: {
      'boundaries/entry-point': [
        'error',
        {
          default: 'disallow',
          policies: [{ target: { type: ['module', 'feature'] }, allow: ['index.ts', 'index.tsx'] }],
        },
      ],
    },
  },
];
