#!/usr/bin/env node
// Puts an image in its registry, signed and with its SBOM (docs/infra/ci-cd.md "Supply chain").
// The tag comes last: in ECR a tag never moves, so an image that has one is complete, and a run
// that stopped halfway can simply run again.
// Run: node scripts/push-image.mjs <repository> <tag> <image.tar> <sbom.json>   (prints the digest)
// CI: .github/actions/push-image, which installs crane and cosign.
import { execFileSync } from 'node:child_process';

function runCommand(command, args) {
  return execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

/** The digest of the image with this tag, or null if no image has it. Any other answer throws. */
function findDigest(repository, tag, run) {
  try {
    return run('crane', ['digest', `${repository}:${tag}`]);
  } catch (error) {
    if (String(error.stderr).includes('MANIFEST_UNKNOWN')) return null;

    throw error;
  }
}

export function pushImage({ repository, tag, archive, sbom }, run = runCommand) {
  const existing = findDigest(repository, tag, run);
  if (existing) return existing;

  const digest = run('crane', ['digest', '--tarball', archive]);
  const image = `${repository}@${digest}`;

  run('crane', ['push', archive, image]);
  run('cosign', ['sign', '--yes', image]);
  run('cosign', ['attest', '--yes', '--type', 'spdxjson', '--predicate', sbom, image]);
  run('crane', ['tag', image, tag]);

  return digest;
}

if (import.meta.main) {
  const [repository, tag, archive, sbom] = process.argv.slice(2);

  if (!sbom) {
    console.error('usage: node scripts/push-image.mjs <repository> <tag> <image.tar> <sbom.json>');
    process.exit(2);
  }

  console.info(pushImage({ repository, tag, archive, sbom }));
}
