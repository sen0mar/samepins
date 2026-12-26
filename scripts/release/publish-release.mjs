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

/**
 * The tag goes on `merged`, main's newest commit: GitHub's default token may not tag a commit whose
 * workflow files differ from main's, and the released code (`commit`) is always a little older.
 */
export function publishRelease({ version, commit, previous, merged }, run = runCommand) {
  const existing = orNull(() => run('gh', ['release', 'view', version]), 'release not found');
  if (existing !== null) return `${version} already exists: a rollback, or a repeated run`;

  const notes = `Code: ${commit}\n\n${describeChanges({ commit, previous }, run)}`;

  return run('gh', [
    ...['release', 'create', version, '--target', merged],
    ...['--title', version, '--notes', notes],
  ]);
}

if (import.meta.main) {
  const { VERSION, BEFORE, MERGED } = process.env;
  const { commit } = readRelease(readFileSync(RELEASE_FILE, 'utf8'));

  // The release file as it was on main before this push; the first release has none.
  const before = runCommand('git', ['ls-tree', '--name-only', BEFORE, RELEASE_FILE])
    ? readRelease(runCommand('git', ['show', `${BEFORE}:${RELEASE_FILE}`])).commit
    : null;

  console.info(publishRelease({ version: VERSION, commit, previous: before, merged: MERGED }));
}
