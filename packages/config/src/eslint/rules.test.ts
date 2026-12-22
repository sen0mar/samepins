import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { lintText } from '../../test/lint-text.js';
import { boundaries } from './boundaries.js';
import { comments } from './comments.js';
import { reactConfig } from './react.js';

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

describe('react: hooks, accessibility and Tailwind layout bans in app/', () => {
  const tailwindEntryPoint = fileURLToPath(
    new URL('../../test/fixtures/tailwind/app.css', import.meta.url),
  );
  // Rooted here, where Tailwind resolves (the hook runs tests from the repo root).
  const eslint = new ESLint({
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.tsx'], languageOptions: { parser: tseslint.parser } },
      ...reactConfig({ tailwindEntryPoint }),
    ],
  });

  const rulesOf = async (code: string, filePath = 'app/x.tsx') => {
    const [result] = await eslint.lintText(code, { filePath });

    return (result?.messages ?? []).map((m) => m.ruleId);
  };

  it('flags a hook called conditionally', async () => {
    const code = `import { useState } from 'react';
export function C({ on }: { on: boolean }) { if (on) { useState(0); } return null; }`;

    expect(await rulesOf(code)).toContain('react-hooks/rules-of-hooks');
  });

  it('flags an image without alt text', async () => {
    expect(await rulesOf('export const C = () => <img src="a.jpg" />;')).toContain(
      'jsx-a11y/alt-text',
    );
  });

  it.each(['h-screen', 'min-h-screen', 'w-[320px]', 'min-w-[12px]', 'overflow-x-hidden'])(
    'bans the class %s',
    async (className) => {
      expect(await rulesOf(`export const C = () => <div className="${className}" />;`)).toEqual([
        'better-tailwindcss/no-restricted-classes',
      ]);
    },
  );

  it('accepts the replacements', async () => {
    const code = 'export const C = () => <div className="min-h-dvh w-80 overflow-x-auto" />;';

    expect(await rulesOf(code)).toEqual([]);
  });

  it('flags an unknown Tailwind class', async () => {
    expect(await rulesOf('export const C = () => <div className="flexx" />;')).toEqual([
      'better-tailwindcss/no-unknown-classes',
    ]);
  });

  it('bans disabling zoom', async () => {
    const code =
      'export const C = () => <meta name="viewport" content="width=device-width, user-scalable=no" />;';

    expect(await rulesOf(code)).toContain('no-restricted-syntax');
  });

  it('leaves files outside app/ alone', async () => {
    expect(await rulesOf('export const C = () => <img src="a.jpg" />;', 'src/x.tsx')).toEqual([]);
  });
});
