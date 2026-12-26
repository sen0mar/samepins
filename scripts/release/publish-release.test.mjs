import { describe, expect, it } from 'vitest';
import { fakeShell } from './fake-shell.mjs';
import { publishRelease } from './publish-release.mjs';

const commit = 'b'.repeat(40);
const previous = 'a'.repeat(40);
const merged = 'c'.repeat(40);
const input = { version: '2027.01.15-bbbbbbb', commit, previous, merged };

const notFound = Object.assign(new Error('Command failed'), { stderr: 'release not found' });

describe('publishRelease', () => {
  it('lists the commits since the release before', () => {
    const { commands, run } = fakeShell({
      'gh release view': notFound,
      'git log': '- feat(web): add the map (1234567)\n',
    });

    publishRelease(input, run);

    expect(commands).toContain(`git log --no-merges --format=- %s (%h) ${previous}..${commit}`);
    expect(commands.at(-1)).toMatch(/^gh release create 2027\.01\.15-bbbbbbb --target c{40} /);
    expect(commands.at(-1)).toContain('- feat(web): add the map (1234567)');
  });

  it('names the exact code, because its tag is on the merged release PR', () => {
    const { commands, run } = fakeShell({ 'gh release view': notFound });

    publishRelease(input, run);

    expect(commands.at(-1)).toContain(`--notes Code: ${commit}`);
  });

  it('says so when it is the first one', () => {
    const { commands, run } = fakeShell({ 'gh release view': notFound });

    publishRelease({ ...input, previous: null }, run);

    expect(commands.at(-1)).toContain('The first release');
  });

  it('does nothing for a release that exists: a rollback, or a run that is repeated', () => {
    const { commands, run } = fakeShell();

    expect(publishRelease(input, run)).toContain('already');
    expect(commands).toHaveLength(1);
  });

  it('stops when GitHub cannot answer', () => {
    const { run } = fakeShell({
      'gh release view': Object.assign(new Error('Command failed'), { stderr: 'HTTP 502' }),
    });

    expect(() => publishRelease(input, run)).toThrow('Command failed');
  });
});
