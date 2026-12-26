#!/usr/bin/env node
// Gives the released images their `release-<version>` label, so that ECR keeps them: it deletes the
// others 14 days after their build, even while they run (docs/infra/ci-cd.md "Versions and image
// retention"). Safe to run again. A release that comes back (a rollback) keeps its first name.
// Run: node scripts/release/label-images.mjs   (prints the version; CI: .github/workflows/release.yml)
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { RELEASE_FILE, readRelease } from './release-file.mjs';
import { orNull, runCommand } from '../shared/run-command.mjs';

const APPS = ['api', 'web'];
const LABEL = 'release-';

const MANIFEST_TYPES = [
  'application/vnd.oci.image.manifest.v1+json',
  'application/vnd.docker.distribution.manifest.v2+json',
];

function registry(run) {
  const ecr = (action, app, ...options) =>
    run('aws', ['ecr', action, '--repository-name', `samepins/${app}`, ...options]);

  return {
    /** The labels of an image (`imageDigest=…` or `imageTag=…`), or null if there is none. */
    findTags(app, id) {
      const answer = orNull(
        () => ecr('describe-images', app, '--image-ids', id, '--output', 'json'),
        'ImageNotFoundException',
      );

      return answer && (JSON.parse(answer).imageDetails[0].imageTags ?? []);
    },

    /** ECR adds a label by storing the same manifest once more, under the new name. */
    addLabel(app, digest, label) {
      const [{ imageManifest, imageManifestMediaType }] = JSON.parse(
        ecr(
          ...['batch-get-image', app, '--image-ids', `imageDigest=${digest}`],
          ...['--accepted-media-types', ...MANIFEST_TYPES, '--output', 'json'],
        ),
      ).images;

      const found = `sha256:${createHash('sha256').update(imageManifest).digest('hex')}`;
      if (found !== digest) throw new Error(`${app}: ${found} is not the image ${digest}`);

      ecr(
        ...['put-image', app, '--image-tag', label, '--image-digest', digest],
        ...['--image-manifest', imageManifest],
        ...['--image-manifest-media-type', imageManifestMediaType],
      );
    },
  };
}

/** `2027.01.15-a1b2c3d`; a rebuild of that commit on the same day gets `.2`. */
function chooseVersion({ release, today }, ecr) {
  const name = `${today.toISOString().slice(0, 10).replaceAll('-', '.')}-${release.commit.slice(0, 7)}`;

  for (let attempt = 1; ; attempt += 1) {
    const version = attempt === 1 ? name : `${name}.${attempt}`;
    if (!APPS.some((app) => ecr.findTags(app, `imageTag=${LABEL}${version}`))) return version;
  }
}

export function labelImages({ release, today }, run = runCommand) {
  const ecr = registry(run);

  const images = APPS.map((app) => {
    const digest = release[app].split('@')[1];
    const tags = ecr.findTags(app, `imageDigest=${digest}`);
    if (!tags) throw new Error(`the ${app} image ${digest} is not in ECR any more`);

    return { app, digest, label: tags.find((tag) => tag.startsWith(LABEL)) };
  });

  const earlier = images.find(({ label }) => label)?.label.slice(LABEL.length);
  const version = earlier ?? chooseVersion({ release, today }, ecr);

  for (const { app, digest, label } of images)
    if (!label) ecr.addLabel(app, digest, `${LABEL}${version}`);

  return version;
}

if (import.meta.main) {
  const release = readRelease(readFileSync(RELEASE_FILE, 'utf8'));

  console.info(labelImages({ release, today: new Date() }));
}
