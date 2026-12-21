import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { lintText } from '../../test/lint-text.js';
import { boundaries } from './boundaries.js';
import { comments } from './comments.js';

describe('eslint-disable comments', () => {
  const config = [...comments, { rules: { 'no-console': 'error' as const } }];

  const disable = (reason: string): string =>
    `// eslint-disable-next-line no-console${reason}\nconsole.log(1);\n`;

  it('need a written reason', async () => {
    const findings = await lintText(config, disable(''), 'src/x.ts');

    expect(findings).toContainEqual({
      rule: '@eslint-community/eslint-comments/require-description',
      severity: 'error',
    });
  });

  it('are accepted with a reason', async () => {
    expect(await lintText(config, disable(' -- the CLI prints here'), 'src/x.ts')).toEqual([]);
  });
});

describe('boundaries: a module or feature is imported only through its index.ts', () => {
  const root = fileURLToPath(new URL('../../test/fixtures/boundaries/', import.meta.url));

  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } },
      ...boundaries,
    ],
  });

  const rulesIn = async (file: string): Promise<(string | null)[]> => {
    const [result] = await eslint.lintFiles([file]);

    return (result?.messages ?? []).map((m) => m.ruleId);
  };

  it.each(['src/modules', 'app/features'])('%s: allows importing index.ts', async (base) => {
    expect(await rulesIn(`${base}/other/through-index.ts`)).toEqual([]);
  });

  it.each(['src/modules', 'app/features'])('%s: refuses deep imports', async (base) => {
    expect(await rulesIn(`${base}/other/deep-import.ts`)).toEqual(['boundaries/dependencies']);
  });

  it.each(['src/modules', 'app/features'])(
    '%s: refuses deep imports ending in .js',
    async (base) => {
      expect(await rulesIn(`${base}/other/deep-import-js.ts`)).toEqual(['boundaries/dependencies']);
    },
  );

  it('allows imports inside the same module', async () => {
    expect(await rulesIn('src/modules/guides/internal.ts')).toEqual([]);
  });
});
