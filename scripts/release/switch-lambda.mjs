#!/usr/bin/env node
// Makes the released version of the map's Lambda the one CloudFront calls (docs/infra/ci-cd.md
// "Lambdas"). A rollback runs this too, with the version of the release before.
// Run: node scripts/release/switch-lambda.mjs   (CI: .github/workflows/release.yml)
import { readFileSync } from 'node:fs';
import { RELEASE_FILE, readRelease } from './release-file.mjs';
import { runCommand } from '../shared/run-command.mjs';

export function switchLambda({ tiles }, run = runCommand) {
  if (!tiles) return 'This release is older than the Lambda: nothing to switch.';

  run('aws', [
    ...['lambda', 'update-alias', '--function-name', 'samepins-map-tiles'],
    ...['--name', 'live', '--function-version', tiles],
  ]);

  return `samepins-map-tiles: version ${tiles} is live`;
}

if (import.meta.main) {
  console.info(switchLambda(readRelease(readFileSync(RELEASE_FILE, 'utf8'))));
}
