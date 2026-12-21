import lint from '@commitlint/lint';
import load from '@commitlint/load';
import { describe, expect, it } from 'vitest';
import config from './index.js';

/** Lints a full commit message with the shared commitlint config; returns the broken rule names. */
async function brokenRules(message: string): Promise<string[]> {
  const { rules, parserPreset } = await load(config);
  const parserOpts = parserPreset?.parserOpts as Record<string, unknown> | undefined;

  const report = await lint(message, rules, parserOpts ? { parserOpts } : {});

  return report.errors.map((e) => e.name);
}

const body = '\n\nWhat changed and why.';

// CLAUDE.md "How to work": Conventional Commits title, imperative, ≤ 72 characters,
// then a blank line and a short body.
describe('commit messages', () => {
  it('accept a conventional title with a body', async () => {
    expect(await brokenRules(`feat(api): add guide search${body}`)).toEqual([]);
  });

  it.each([
    { why: 'no type', message: `Added guide search${body}`, rule: 'type-empty' },
    { why: 'an unknown type', message: `feature: add guide search${body}`, rule: 'type-enum' },
    {
      why: 'a capitalised subject',
      message: `feat: Add guide search${body}`,
      rule: 'subject-case',
    },
    {
      why: 'a title over 72 characters',
      message: `feat: ${'a'.repeat(67)}${body}`,
      rule: 'header-max-length',
    },
    { why: 'no body', message: 'feat(api): add guide search', rule: 'body-empty' },
  ])('refuse $why', async ({ message, rule }) => {
    expect(await brokenRules(message)).toContain(rule);
  });

  it('accept a title of exactly 72 characters', async () => {
    expect(await brokenRules(`feat: ${'a'.repeat(66)}${body}`)).toEqual([]);
  });
});
