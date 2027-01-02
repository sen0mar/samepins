#!/usr/bin/env node
// Makes the released version of each Lambda the one that runs (docs/infra/ci-cd.md "Lambdas"). A
// rollback runs this too, with the versions of the release before.
// Run: node scripts/release/switch-lambda.mjs   (CI: .github/workflows/release.yml)
import { readFileSync } from 'node:fs';
import { LAMBDAS, RELEASE_FILE, readRelease } from './release-file.mjs';
import { runCommand } from '../shared/run-command.mjs';

export function switchLambdas(release, run = runCommand) {
  const done = Object.entries(LAMBDAS).map(([lambda, { functionName }]) => {
    const version = release[lambda];
    if (!version) return `${functionName}: this release is older, nothing to switch`;

    run('aws', [
      ...['lambda', 'update-alias', '--function-name', functionName],
      ...['--name', 'live', '--function-version', version],
    ]);

    return `${functionName}: version ${version} is live`;
  });

  return done.join('\n');
}

if (import.meta.main) {
  console.info(switchLambdas(readRelease(readFileSync(RELEASE_FILE, 'utf8'))));
}
