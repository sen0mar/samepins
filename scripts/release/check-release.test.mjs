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

const onlyTheRelease = { 'git diff': 'deploy/releases/prod.yaml\n' };

const rendered = `image: registry/samepins/api:${image}\nimage: registry/samepins/web:${image}\n`;

describe('checkRelease', () => {
  it('lints and renders the chart of the commit it releases, not the one on main', () => {
    const { commands, run } = fakeShell({ ...onlyTheRelease, 'helm template': rendered });

    checkRelease(file, run);

    expect(commands).toContain(`git merge-base --is-ancestor ${commit} origin/main`);
    expect(commands.find((line) => line.startsWith('git archive'))).toMatch(
      `${commit} deploy/app deploy/charts/samepins`,
    );

    const helm = commands.filter((line) => line.startsWith('helm'));
    expect(helm.map((line) => line.split(' ')[1])).toEqual(['lint', 'template']);
  });

  it("renders it with prod's settings, like Flux", () => {
    const { commands, run } = fakeShell({ ...onlyTheRelease, 'helm template': rendered });

    checkRelease(file, run);

    for (const line of commands.filter((command) => command.startsWith('helm')))
      expect(line).toMatch(/--values \S+\/deploy\/charts\/samepins\/values-prod\.yaml/);
  });

  it('refuses a PR that changes anything next to the release: its title could hide a deploy', () => {
    const { run } = fakeShell({ 'git diff': 'apps/web/app/root.tsx\ndeploy/releases/prod.yaml\n' });

    expect(() => checkRelease(file, run)).toThrow('changes only');
  });

  it('refuses to remove the release', () => {
    const { run } = fakeShell(onlyTheRelease);

    expect(() => checkRelease(null, run)).toThrow('first release');
  });

  it('refuses a commit that is not on main', () => {
    const { run } = fakeShell({ ...onlyTheRelease, 'git merge-base': new Error('exit code 1') });

    expect(() => checkRelease(file, run)).toThrow('is not on main');
  });

  it('refuses a chart that does not use both images', () => {
    const { run } = fakeShell({
      ...onlyTheRelease,
      'helm template': `image: registry/samepins/api:${image}\n`,
    });

    expect(() => checkRelease(file, run)).toThrow('samepins/web');
  });
});
