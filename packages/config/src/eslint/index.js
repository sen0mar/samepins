// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { boundaries } from './boundaries.js';
import { comments } from './comments.js';
import { CONFIG_FILES } from './limits.js';
import { sizeLimits } from './size-limits.js';

/**
 * The ESLint preset every package uses: TypeScript strict with type information (no `any`),
 * reasoned disable comments, import boundaries and the size limits.
 * Usage in a package's eslint.config.js: `export default createConfig(import.meta.dirname);`
 * @param {string} packageDir the package's folder, where its tsconfig.json lives
 * @returns {import('eslint').Linter.Config[]}
 */
export function createConfig(packageDir) {
  return [
    { name: 'samepins/ignores', ignores: ['dist/**', 'coverage/**', 'test/fixtures/**'] },

    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,

    {
      name: 'samepins/type-info',
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir: packageDir,
        },
      },
    },

    // One-line config files sit outside the package's tsconfig: lint them without type info.
    { ...tseslint.configs.disableTypeChecked, files: CONFIG_FILES },

    ...comments,
    ...boundaries,
    ...sizeLimits,
  ];
}
