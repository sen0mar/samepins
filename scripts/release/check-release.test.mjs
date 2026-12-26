import { describe, expect, it } from 'vitest';
import { checkRelease } from './check-release.mjs';
import { formatRelease } from './release-file.mjs';

const commit = 'a'.repeat(40);
const image = `${commit}@sha256:${'1'.repeat(64)}`;
const file = formatRelease({ commit, api: image, web: image });

/** Records every command; `answers` holds what a command prints, or the error it stops with. */
const fakeShell = (answers = {}) => {
  const commands = [];

  const run = (command, args) => {
    const line = [command, ...args].join(' ');
    commands.push(line);
    const answer = Object.entries(answers).find(([start]) => line.startsWith(start))?.[1] ?? '';
    if (answer instanceof Error) throw answer;

    return answer;
  };

  return { commands, run };
};

const rendered = `image: registry/samepins/api:${image}\nimage: registry/samepins/web:${image}\n`;

describe('checkRelease', () => {
  it('lints and renders the chart of the commit it releases, not the one on main', () => {
    const { commands, run } = fakeShell({ 'helm template': rendered });

    checkRelease(file, run);

    expect(commands[0]).toBe(`git merge-base --is-ancestor ${commit} origin/main`);
    expect(commands[1]).toMatch(`${commit} deploy/charts/samepins`);
    expect(commands.filter((line) => line.startsWith('helm lint --strict'))).toHaveLength(1);
  });

  it('refuses a commit that is not on main', () => {
    const { run } = fakeShell({ 'git merge-base': new Error('exit code 1') });

    expect(() => checkRelease(file, run)).toThrow('is not on main');
  });

  it('refuses a chart that does not use both images', () => {
    const { run } = fakeShell({ 'helm template': `image: registry/samepins/api:${image}\n` });

    expect(() => checkRelease(file, run)).toThrow('samepins/web');
  });
});
