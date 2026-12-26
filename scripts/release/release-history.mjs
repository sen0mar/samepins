// What was released when, from git's history of the release file. Needs git's full history.
import { RELEASE_FILE, readRelease } from './release-file.mjs';
import { runCommand } from '../shared/run-command.mjs';

/** The release in the file at `commit`, or null before the first one. */
export function readReleaseAt(commit, run = runCommand) {
  if (!run('git', ['ls-tree', '--name-only', commit, RELEASE_FILE])) return null;

  return readRelease(run('git', ['show', `${commit}:${RELEASE_FILE}`]));
}

/** The release on main now, and the one it replaced. `--first-parent`: only what main itself went through. */
export function readReleases(run = runCommand) {
  const merge = run('git', [
    ...['log', '-1', '--first-parent', '--format=%H'],
    ...['--', RELEASE_FILE],
  ]).trim();

  return { released: readReleaseAt(merge, run), previous: readReleaseAt(`${merge}^`, run) };
}
