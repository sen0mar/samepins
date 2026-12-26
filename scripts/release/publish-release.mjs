#!/usr/bin/env node
// Creates the GitHub Release: the version, the commit, and what changed since the release before
// (docs/infra/ci-cd.md "Versions and image retention"). Safe to run again.
// Run by .github/workflows/release.yml, with the settings read at the end; needs git's full history.
import { readFileSync } from 'node:fs';
import { RELEASE_FILE, readRelease } from './release-file.mjs';
import { orNull, runCommand } from './run-command.mjs';

function describeChanges({ commit, previous }, run) {
  if (!previous) return 'The first release: everything built so far.';

  return run('git', [...['log', '--no-merges', '--format=- %s (%h)'], `${previous}..${commit}`]);
}

/** The commit released before this push to main (`before`: main's commit until then), if any. */
export function findPrevious(before, run = runCommand) {
  if (!run('git', ['ls-tree', '--name-only', before, RELEASE_FILE])) return null;

  return readRelease(run('git', ['show', `${before}:${RELEASE_FILE}`])).commit;
}

/**
 * The tag goes on main's newest commit: GitHub's default token may not tag a commit whose workflow
 * files differ from main's, and the released code (`commit`) is always older.
 */
export function publishRelease({ version, commit, previous }, run = runCommand) {
  const existing = orNull(() => run('gh', ['release', 'view', version]), 'release not found');
  if (existing !== null) return `${version} already exists: a rollback, or a repeated run`;

  const notes = `Code: ${commit}\n\n${describeChanges({ commit, previous }, run)}`;

  return run('gh', [
    ...['release', 'create', version, '--target', 'main'],
    ...['--title', version, '--notes', notes],
  ]);
}

if (import.meta.main) {
  const { VERSION, BEFORE } = process.env;
  const { commit } = readRelease(readFileSync(RELEASE_FILE, 'utf8'));

  console.info(publishRelease({ version: VERSION, commit, previous: findPrevious(BEFORE) }));
}
