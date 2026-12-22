// @ts-check
import betterTailwind from 'eslint-plugin-better-tailwindcss';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';

/** React code lives in `app/` (apps/web; docs/tech-stack/repository.md "Frontend layout"). */
const REACT_FILES = ['app/**/*.{ts,tsx}'];

/**
 * Layout bans from docs/frontend/platform.md "Responsive scaling" ("Enforcement"): they break
 * phones (100vh under the browser bars, fixed pixel widths) or hide overflow bugs.
 */
const RESTRICTED_CLASSES = [
  {
    pattern: '^(min-|max-)?h-screen$',
    message: 'Use dvh/svh (h-dvh, min-h-svh): 100vh hides under phone browser bars',
  },
  { pattern: '^.*\\[100vh\\]$', message: 'Use dvh/svh instead of 100vh' },
  { pattern: '^(min-|max-)?w-\\[[\\d.]+px\\]$', message: 'Use rem widths, never fixed pixels' },
  {
    pattern: '^overflow-x-hidden$',
    message: 'Fix the overflow instead: this hides bugs and breaks sticky elements',
  },
];

/**
 * Rules for React code: hooks, accessibility (jsx-a11y) and Tailwind classes (correctness
 * rules + the layout bans). `tailwindEntryPoint` is the app's main CSS file.
 * @param {{ tailwindEntryPoint: string }} options
 * @returns {import('eslint').Linter.Config[]}
 */
export function reactConfig({ tailwindEntryPoint }) {
  return [
    { ...reactHooks.configs.flat['recommended-latest'], files: REACT_FILES },
    { ...jsxA11y.flatConfigs.recommended, files: REACT_FILES },
    {
      name: 'samepins/react',
      files: REACT_FILES,
      plugins: { 'better-tailwindcss': betterTailwind },
      settings: { 'better-tailwindcss': { entryPoint: tailwindEntryPoint } },
      rules: {
        ...betterTailwind.configs['correctness-error'].rules,
        'better-tailwindcss/no-restricted-classes': ['error', { restrict: RESTRICTED_CLASSES }],
        'no-restricted-syntax': [
          'error',
          {
            selector: 'JSXAttribute[name.name="content"] Literal[value=/user-scalable\\s*=\\s*no/]',
            message: 'Never disable zoom (WCAG 1.4.4)',
          },
        ],
      },
    },
  ];
}

/**
 * Needs typescript-eslint, so the preset adds it after its TypeScript rules.
 * @type {import('eslint').Linter.Config}
 */
export const reactRouterThrows = {
  name: 'samepins/react-router-throws',
  files: REACT_FILES,
  rules: {
    // React Router's way to answer 404s and redirects from loaders.
    '@typescript-eslint/only-throw-error': [
      'error',
      {
        allow: [
          { from: 'package', package: 'react-router', name: 'DataWithResponseInit' },
          { from: 'lib', name: 'Response' },
        ],
      },
    ],
  },
};
