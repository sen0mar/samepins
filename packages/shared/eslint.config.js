import { createConfig } from '@samepins/config/eslint';

export default [
  ...createConfig(import.meta.dirname),
  {
    files: ['src/**/*.ts'],
    ignores: ['src/zod.ts'],
    rules: {
      'no-restricted-imports': ['error', { name: 'zod', message: "Take `z` from 'src/zod.ts'." }],
    },
  },
];
