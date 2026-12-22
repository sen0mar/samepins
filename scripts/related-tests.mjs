#!/usr/bin/env node
// Runs the tests related to the staged files (commit-msg hook, lefthook.yml).
// A `test:` commit is the red step of TDD (docs/tech-stack/practices.md "TDD"): its tests may
// fail, so it shows the result without blocking. Every other commit needs them green.
// Run: node scripts/related-tests.mjs <commit message file> <staged files…>
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const [messageFile, ...files] = process.argv.slice(2);
const title = readFileSync(messageFile, 'utf8').split('\n')[0] ?? '';
const isRedStep = /^test(\([^)]*\))?!?:/.test(title);

const run = spawnSync(
  'pnpm',
  ['exec', 'vitest', 'related', '--run', '--passWithNoTests', ...files],
  {
    stdio: 'inherit',
  },
);

if (run.status !== 0 && isRedStep) {
  console.log('related tests: failing, allowed on a `test:` commit (the red step of TDD)');
  process.exit(0);
}

process.exit(run.status ?? 1);
