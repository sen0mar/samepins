#!/usr/bin/env node
// Checks a release PR (docs/infra/ci-cd.md "Release PR"): it changes only the release file, the
// file holds a release and nothing else, its commit is on main, and the chart of that commit
// renders with its images.
// Run: node scripts/release/check-release.mjs   (needs git's full history and helm; CI: the
// `k3d` job in ci.yml)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { RELEASE_FILE, parseRelease } from './release-file.mjs';

const CHART = 'deploy/charts/samepins';

/** What Flux applies from the released commit. */
const APP = 'deploy/app';

function runCommand(command, args) {
  return execFileSync(command, args, { encoding: 'utf8' });
}

/** Merging a release deploys, so no other PR may carry one along. */
function checkNothingElseChanges(run) {
  const changed = run('git', ['diff', '--name-only', 'origin/main...HEAD']).trim();

  if (changed !== RELEASE_FILE)
    throw new Error(`a release PR changes only ${RELEASE_FILE}, this one:\n${changed}`);
}

function checkCommitIsOnMain(commit, run) {
  try {
    run('git', ['merge-base', '--is-ancestor', commit, 'origin/main']);
  } catch (error) {
    throw new Error(`commit ${commit} is not on main`, { cause: error });
  }
}

function renderChart({ commit, api, web }, folder, run) {
  const archive = path.join(folder, 'chart.tar');
  const chart = path.join(folder, CHART);
  const settings = [
    ...['--values', path.join(chart, 'values-prod.yaml')],
    ...['--set-string', `images.api.tag=${api},images.web.tag=${web}`],
  ];

  // git stops if the commit lacks one of them.
  run('git', ['archive', '--output', archive, commit, APP, CHART]);
  run('tar', ['-xf', archive, '-C', folder]);
  run('helm', ['lint', '--strict', chart, ...settings]);

  return run('helm', ['template', 'samepins', chart, ...settings]);
}

export function checkRelease(text, run = runCommand) {
  checkNothingElseChanges(run);

  if (text === null)
    throw new Error('the first release has none before it to go back to: fix it with a new one');

  const release = parseRelease(text);
  checkCommitIsOnMain(release.commit, run);

  const folder = mkdtempSync(path.join(tmpdir(), 'release-'));

  try {
    const rendered = renderChart(release, folder, run);

    for (const app of ['api', 'web']) {
      const image = `samepins/${app}:${release[app]}`;
      if (!rendered.includes(image)) throw new Error(`the chart doesn't use ${image}`);
    }
  } finally {
    rmSync(folder, { recursive: true });
  }

  return release;
}

if (import.meta.main) {
  const { commit } = checkRelease(
    existsSync(RELEASE_FILE) ? readFileSync(RELEASE_FILE, 'utf8') : null,
  );

  console.info(`✓ ${commit} is on main, and its chart renders with its images`);
}
