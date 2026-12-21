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
      // The TypeScript resolver maps `./x.js` imports to `./x.ts`, so no import slips past.
      'import/resolver': { typescript: true },
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          policies: [
            {
              disallow: {
                to: {
                  element: { types: ['module', 'feature'], fileInternalPath: '!index.{ts,tsx}' },
                },
              },
              message: 'Import another module or feature only through its index.ts',
            },
          ],
        },
      ],
    },
  },
];
